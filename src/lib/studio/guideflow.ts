import "server-only";
import sharp, { type Sharp } from "sharp";
import { db } from "../db";
import { saveScreenshot } from "../media";
import { usesClaude } from "./connections";
import { GUIDEFLOW_JOB, PRESENTERS, type Draft } from "./draft";
import { startWorker } from "./jobs";
import type { PlanInput } from "./writer";

// A walkthrough recorded with Guideflow, from its HTML export ("Download as HTML"): one picture per step, with Guideflow's
// blue bubble and a blue ring or dot on the place to click drawn into it. The export has no other text and no positions,
// so the pictures are all there is. Here they are cut out of Guideflow's player frame, the ring is found, and repeated
// pictures are left out. Claude then writes the steps from the pictures (`writeWalkthrough` in `writer.ts`). A link to
// the walkthrough gives clean pictures with captions and positions instead (`screensOfLink`).

export const GUIDEFLOW_MAX_MB = 80;
/** More pictures than this are too many for one look by Claude. */
const MAX_SCREENS = 60;

export type Screen = Extract<PlanInput, { for: "guideflow" }>["screens"][number];

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#8203;/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The name of the walkthrough and its pictures, in order. Throws a message for the author if it isn't an export. */
export function readGuideflow(html: string) {
  const title = decode(/<h1[^>]*>(?:\s*<a[^>]*>)?([^<]+)/i.exec(html)?.[1] ?? "");
  const pictures = [
    ...html.matchAll(/<img\b[^>]*?\bsrc="data:image\/(?:png|jpe?g|webp);base64,([^"]+)"/gi),
  ].map((m) => m[1]);
  if (pictures.length === 0) {
    const linked = /<img\b[^>]*?\bsrc="https?:/i.test(html);
    throw new GuideflowError(
      linked
        ? "This file links to its pictures instead of containing them. Download the walkthrough from Guideflow as HTML, with the pictures in it."
        : "There are no pictures in this file. Use the HTML file that Guideflow downloads for a walkthrough.",
    );
  }
  return { title, pictures };
}

export class GuideflowError extends Error {}

/** The pixels of a picture, as red, green and blue. */
type Raw = { data: Buffer; width: number; height: number };

const rowLight = ({ data, width }: Raw, y: number) => {
  let sum = 0;
  let n = 0;
  for (let x = Math.round(width * 0.15); x < width * 0.85; x += 8, n++) {
    const i = (y * width + x) * 3;
    sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
  }
  return sum / n;
};

/**
 * The part of the picture inside Guideflow's player: below its white bar with "My Guideflow", whose lower edge is a thin
 * grey line, and inside its thin frame at the sides. A picture without that bar stays whole.
 */
function insideFrame(raw: Raw) {
  const { width, height } = raw;
  const scale = width / 1920;
  for (let y = Math.round(height * 0.035); y < height * 0.09; y++) {
    const line = rowLight(raw, y) < 247;
    const above = [1, 2, 3].every((d) => rowLight(raw, y - d) >= 250);
    if (line && above) {
      const left = Math.round(3 * scale);
      return {
        left,
        top: y + 1,
        width: width - left - Math.round(6 * scale),
        height: height - y - 1,
      };
    }
  }
  return { left: 0, top: 0, width, height };
}

/**
 * Where Guideflow marks the place: the middle of its blue ring, or of its blue dot, as parts of the picture. Null if there
 * is no mark, as on a step that only explains.
 */
function markOf({ data, width: W, height: H }: Raw): [number, number] | null {
  const blue = new Uint8Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 3) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Guideflow's blue, about rgb(64, 128, 230). The product's own dark blue has much less green.
    blue[p] = r >= 30 && r <= 110 && g >= 100 && g <= 160 && b >= 200 && b - r >= 120 ? 1 : 0;
  }
  // The face of a bubble is solid blue. A ring is thin.
  const K = Math.max(3, Math.round(W / 480));
  const solid = new Uint8Array(W * H);
  for (let y = K; y < H - K; y++) {
    for (let x = K; x < W - K; x++) {
      let all = 1;
      for (let dy = -K; dy <= K && all; dy += K) {
        for (let dx = -K; dx <= K; dx += K) {
          if (!blue[(y + dy) * W + x + dx]) {
            all = 0;
            break;
          }
        }
      }
      solid[y * W + x] = all;
    }
  }
  type Part = {
    n: number;
    solid: number;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  const parts: Part[] = [];
  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  for (let start = 0; start < W * H; start++) {
    if (!blue[start] || seen[start]) continue;
    const part: Part = { n: 0, solid: 0, x0: W, y0: H, x1: 0, y1: 0 };
    parts.push(part);
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const p = stack.pop()!;
      const x = p % W;
      const y = (p - x) / W;
      part.n++;
      part.solid += solid[p];
      part.x0 = Math.min(part.x0, x);
      part.x1 = Math.max(part.x1, x);
      part.y0 = Math.min(part.y0, y);
      part.y1 = Math.max(part.y1, y);
      const next = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W];
      for (const q of next) {
        if (q >= 0 && q < W * H && blue[q] && !seen[q]) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
  }
  const scale = W / 1920;
  const bubbles = parts.filter((p) => p.solid > 400 * scale * scale);
  const inBubble = (p: Part) =>
    bubbles.some(
      (b) =>
        b !== p && p.x0 >= b.x0 - 4 && p.x1 <= b.x1 + 4 && p.y0 >= b.y0 - 4 && p.y1 <= b.y1 + 4,
    );
  const shaped = (p: Part, min: number, max: number, fill: [number, number]) => {
    const w = p.x1 - p.x0 + 1;
    const h = p.y1 - p.y0 + 1;
    const f = p.n / (w * h);
    return (
      w >= min * scale &&
      w <= max * scale &&
      h >= min * scale &&
      h <= max * scale &&
      w / h >= 0.75 &&
      w / h <= 1.33 &&
      f > fill[0] &&
      f < fill[1] &&
      !inBubble(p)
    );
  };
  const rings = parts.filter((p) => shaped(p, 22, 90, [0.12, 0.6])).sort((a, b) => b.n - a.n);
  const dots = parts.filter((p) => shaped(p, 12, 40, [0.62, 0.9])).sort((a, b) => b.n - a.n);
  const mark = rings[0] ?? dots[0];
  if (!mark) return null;
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [round((mark.x0 + mark.x1) / 2 / W), round((mark.y0 + mark.y1) / 2 / H)];
}

/** A tiny grey copy of a picture, to see if two pictures look the same. */
const lookOf = (picture: Sharp) =>
  picture.clone().resize(64, 32, { fit: "fill" }).greyscale().raw().toBuffer();

const alike = (a: Buffer, b: Buffer) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length < 2;
};

/** Cuts the pictures out of the player, finds their marks and keeps them as screenshots. */
export async function screensOf(pictures: string[]) {
  const screens: Screen[] = [];
  let before: Buffer | null = null;
  let repeated = 0;
  for (const picture of pictures) {
    if (screens.length === MAX_SCREENS) break;
    const original = Buffer.from(picture, "base64");
    const whole = await sharp(original, { limitInputPixels: 40_000_000 })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const crop = insideFrame({
      data: whole.data,
      width: whole.info.width,
      height: whole.info.height,
    });
    const cut = sharp(original, { limitInputPixels: 40_000_000 }).extract(crop);
    // The same picture twice in a row is one step. Guideflow sometimes saves a step twice.
    const look = await lookOf(cut);
    if (before && alike(before, look)) {
      repeated++;
      continue;
    }
    before = look;
    // At its full size: on a smaller copy, Guideflow's thinner rings are lost.
    const [png, raw] = await Promise.all([
      cut.clone().png().toBuffer(),
      cut.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true }),
    ]);
    const mark = markOf({ data: raw.data, width: raw.info.width, height: raw.info.height });
    const { image, imageWidth, imageHeight } = await saveScreenshot(png);
    screens.push({ image: { name: image, width: imageWidth, height: imageHeight }, mark });
  }
  return { screens, repeated, more: Math.max(0, pictures.length - repeated - screens.length) };
}

// A Guideflow link ("Share" > link, https://app.guideflow.com/player/...) gives more than the export: the player page holds
// the walkthrough as data, with clean pictures of the screens, the caption of each step and where its hotspot is, in
// percent of the picture. A picture that several steps share is downloaded once.

const PLAYER_HOSTS = /^(?:app\.)?guideflow\.com$/;
const PICTURES = "https://storage.googleapis.com/guideflow-images/";
const LINK_MAX_MB = 15;
const PICTURE_MAX_MB = 25;

/** Fetches what Guideflow serves, without going anywhere else. Throws a message for the author if it can't. */
async function fetchFrom(url: URL, allowed: (url: URL) => boolean, maxMb: number) {
  for (let hops = 0; hops < 4; hops++) {
    if (url.protocol !== "https:" || !allowed(url)) {
      throw new GuideflowError("This link doesn't lead to a Guideflow walkthrough.");
    }
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
      headers: { accept: "text/html,image/*" },
    }).catch(() => null);
    if (!response) throw new GuideflowError("Guideflow didn't answer. Try again in a minute.");
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      url = new URL(next, url);
      continue;
    }
    if (response.status === 404 || response.status === 403) {
      throw new GuideflowError(
        "Guideflow doesn't show this walkthrough. Check the link, and that the walkthrough is shared publicly.",
      );
    }
    if (!response.ok) throw new GuideflowError("Guideflow didn't answer. Try again in a minute.");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > maxMb * 1024 * 1024)
      throw new GuideflowError("This walkthrough is too large.");
    return bytes;
  }
  throw new GuideflowError("This link doesn't lead to a Guideflow walkthrough.");
}

type Slide = {
  orderId?: number;
  slideKind?: string;
  hidden?: boolean;
  imageUrl?: string | null;
  /** The player's frame, which the picture is fitted into. The hotspot is in percent of the frame. */
  width?: number;
  height?: number;
  data?: { tools?: { type?: string; data?: { data?: { point?: { data?: Point } } } }[] };
};
type Point = { x?: number; y?: number; text?: string };

/** The walkthrough in the state that the player page carries, wherever it is in it. */
function flowIn(state: unknown): { name?: string; slides: Slide[] } | null {
  if (!state || typeof state !== "object") return null;
  if (Array.isArray(state)) {
    for (const item of state.slice(0, 50)) {
      const found = flowIn(item);
      if (found) return found;
    }
    return null;
  }
  const record = state as Record<string, unknown>;
  if (
    Array.isArray(record.slides) &&
    record.slides.some((s) => s && typeof s === "object" && "imageUrl" in s)
  ) {
    return record as { name?: string; slides: Slide[] };
  }
  for (const value of Object.values(record)) {
    const found = flowIn(value);
    if (found) return found;
  }
  return null;
}

/** The address of a walkthrough's player from what the author pasted. Throws a message for the author if it isn't one. */
export function playerOf(link: string) {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new GuideflowError("Paste the whole link, starting with https://");
  }
  if (!PLAYER_HOSTS.test(url.hostname) || !/^\/(?:player|embed)\/[\w-]+/.test(url.pathname)) {
    throw new GuideflowError(
      "This isn't a Guideflow player link. In Guideflow, choose Share, and copy the link to the walkthrough.",
    );
  }
  return url;
}

/** The name, the screens and the captions of a walkthrough that Guideflow shares by link. */
export async function screensOfLink(link: string) {
  const page = (
    await fetchFrom(playerOf(link), (u) => PLAYER_HOSTS.test(u.hostname), LINK_MAX_MB)
  ).toString("utf8");
  const json = /<script[^>]*\bid="serverApp-state"[^>]*>([\s\S]*?)<\/script>/.exec(page)?.[1];
  if (!json) {
    throw new GuideflowError(
      "Guideflow didn't send the walkthrough. Check that it is shared publicly, or download it as HTML instead.",
    );
  }
  let state: unknown;
  try {
    state = JSON.parse(json);
  } catch {
    // Angular writes its state with its own short entities.
    const plain = json
      .replace(/&q;/g, '"')
      .replace(/&s;/g, "'")
      .replace(/&l;/g, "<")
      .replace(/&g;/g, ">")
      .replace(/&a;/g, "&");
    try {
      state = JSON.parse(plain);
    } catch {
      throw new GuideflowError(
        "Guideflow's page couldn't be read. Download the walkthrough as HTML instead.",
      );
    }
  }
  const flow = flowIn(state);
  const slides = (flow?.slides ?? [])
    .filter((s) => !s.hidden && s.slideKind !== "Overlay" && s.imageUrl?.startsWith(PICTURES))
    .sort((a, b) => (a.orderId ?? 0) - (b.orderId ?? 0));
  if (slides.length === 0) throw new GuideflowError("This walkthrough has no screens.");

  const steps: { slide: Slide; spot: number[] | null; caption: string }[] = [];
  let repeated = 0;
  let before = "";
  for (const slide of slides) {
    if (steps.length === MAX_SCREENS) break;
    const point = slide.data?.tools?.find((t) => t.type === "cta")?.data?.data?.point?.data;
    const caption = decode((point?.text ?? "").replace(/<[^>]+>/g, " ")).slice(0, 600);
    const spot =
      Number.isFinite(point?.x) && Number.isFinite(point?.y) ? [point!.x!, point!.y!] : null;
    // The same step twice in a row is one. Guideflow sometimes keeps a step twice.
    const same = `${slide.imageUrl} ${spot} ${caption}`;
    if (same === before) {
      repeated++;
      continue;
    }
    before = same;
    steps.push({ slide, spot, caption });
  }

  // Each picture once, a few at a time.
  const urls = [...new Set(steps.map((s) => s.slide.imageUrl!))];
  const saved = new Map<string, Screen["image"]>();
  const keep = async (url: string) => {
    const bytes = await fetchFrom(new URL(url), (u) => u.href.startsWith(PICTURES), PICTURE_MAX_MB);
    const kept = await saveScreenshot(bytes).catch(() => {
      throw new GuideflowError("A picture of this walkthrough couldn't be read.");
    });
    saved.set(url, { name: kept.image, width: kept.imageWidth, height: kept.imageHeight });
  };
  for (let i = 0; i < urls.length; i += 4) await Promise.all(urls.slice(i, i + 4).map(keep));

  const screens = steps.map(({ slide, spot, caption }): Screen => {
    const image = saved.get(slide.imageUrl!)!;
    return { image, mark: spot && markIn(spot, slide, image), ...(caption && { caption }) };
  });
  return { title: decode(flow?.name ?? ""), screens, repeated };
}

async function fromHtml(html: string) {
  const { title, pictures } = readGuideflow(html);
  return { title, ...(await screensOf(pictures)) };
}

/**
 * The hotspot as parts of the picture. The player fits the picture into its frame without cutting it, so a picture of
 * another shape has bands at two sides.
 */
function markIn(
  [x, y]: number[],
  { width: frameWidth, height: frameHeight }: Slide,
  { width, height }: Screen["image"],
): [number, number] {
  const part = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
  if (!frameWidth || !frameHeight) return [part(x / 100), part(y / 100)];
  const scale = Math.min(frameWidth / width, frameHeight / height);
  const left = (frameWidth - width * scale) / 2;
  const top = (frameHeight - height * scale) / 2;
  return [
    part(((x / 100) * frameWidth - left) / scale / width),
    part(((y / 100) * frameHeight - top) / scale / height),
  ];
}

/** Where a Guideflow walkthrough comes from. */
export type GuideflowSource = { html: string } | { link: string };

/**
 * Starts making steps from a Guideflow walkthrough: a whole subsection of the Product Walkthrough, or, with `topicId`,
 * the steps of that topic. Returns a message for the author if it can't.
 */
export async function startGuideflow(
  training: { id: string; draft: Draft; product: { name: string } },
  source: GuideflowSource,
  userId: string,
  topicId?: string,
): Promise<string | null> {
  if (!usesClaude()) return "Claude isn't connected yet. It writes the steps from the pictures.";
  const section = topicId
    ? training.draft.sections.find((s) => s.topics.some((t) => t.id === topicId))
    : undefined;
  const topic = section?.topics.find((t) => t.id === topicId);
  if (topicId && !topic) return "This topic isn't in the training any more.";
  const room = topic ? 40 - topic.steps.length : MAX_SCREENS;
  if (room < 1) return "This topic has 40 steps already. Put the walkthrough in a new topic.";
  const waiting = await db.studioJob.count({
    where: {
      trainingId: training.id,
      topicId: topicId ?? GUIDEFLOW_JOB,
      kind: "PLAN",
      status: { in: ["QUEUED", "RUNNING"] },
    },
  });
  if (waiting > 0) {
    return topic
      ? "Claude is writing this topic already. Wait until the steps are there."
      : "A Guideflow walkthrough is being made already. Wait until it is in the list.";
  }
  const { title, screens } =
    "link" in source ? await screensOfLink(source.link) : await fromHtml(source.html);
  if (screens.length === 0) return "This walkthrough has no screens.";
  const input: PlanInput = {
    for: "guideflow",
    training: training.product.name,
    title: title.slice(0, 80),
    host: PRESENTERS[training.draft.presenter].host,
    presenter: training.draft.presenter,
    screens: screens.slice(0, room),
    ...(topic && section && { topic: { title: topic.title, section: section.title } }),
  };
  await db.studioJob.create({
    data: {
      id: `plan-${crypto.randomUUID()}`,
      kind: "PLAN",
      trainingId: training.id,
      topicId: topicId ?? GUIDEFLOW_JOB,
      input,
      createdById: userId,
    },
  });
  await startWorker();
  return null;
}
