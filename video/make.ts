// Makes the videos of the admin page. `src/lib/studio/worker.ts` starts it and sends one job per line, as JSON. It
// answers with lines of JSON too: {"id", "progress"}, then {"id", "done": true} or {"id", "error"}.
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { copyFileSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import type { VideoProps } from "./cartoon/scene";
import { MAX_JUMP, checkFrames } from "./frames";
import type { Word } from "./src/scene";
import { toCartoon } from "./studio";
import type { SimpleScene } from "../src/lib/studio/scene";

export type Job = {
  id: string;
  title: string;
  /** Shown above the title of an opening: the training and the section. */
  label: [string, string];
  scene: SimpleScene;
  words: Word[];
  /** MP3 */
  sound: string;
  output: string;
  /** Only the last picture, as PNG. */
  still?: boolean;
};

const REST = 900;
const say = (message: object) => process.stdout.write(`${JSON.stringify(message)}\n`);

const sounds = mkdtempSync(path.join(tmpdir(), "elevate-sound-"));
process.on("exit", () => rmSync(sounds, { recursive: true, force: true }));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => process.exit());

let ready: ReturnType<typeof prepare> | undefined;
async function prepare() {
  mkdirSync(sounds, { recursive: true });
  const [serveUrl, browser] = await Promise.all([
    // A link, because the recordings arrive later.
    bundle({ entryPoint: path.join(import.meta.dirname, "cartoon/root.tsx"), publicDir: sounds, symlinkPublicDir: true }),
    openBrowser("chrome"),
  ]);
  return { serveUrl, browser };
}

/** With fewer words: first without the small text, and then with less of it. */
function lighter(scene: SimpleScene): SimpleScene | null {
  if (!("points" in scene) || !scene.points.some((p) => p.text)) return null;
  return { ...scene, points: scene.points.map((p) => ({ ...p, text: null })) };
}

async function make(job: Job) {
  const { serveUrl, browser } = await (ready ??= prepare());
  const file = `${job.id}.mp3`;
  copyFileSync(job.sound, path.join(sounds, file));

  for (let scene: SimpleScene | null = job.scene; scene; ) {
    const tight: string[] = [];
    const props: VideoProps = {
      scene: toCartoon(job.title, scene, job.words, job.label),
      words: job.words.map((w) => ({ ...w, start: w.start + 300, end: w.end + 300 })),
      audio: [{ file, start: 300 }],
      pause: null,
      length: job.words.at(-1)!.end + 300 + REST,
    };
    const base = {
      serveUrl,
      puppeteerInstance: browser,
      inputProps: props,
      onBrowserLog: ({ text }: { text: string }) => void (text.includes("DOESN'T FIT") && tight.push(text)),
    };
    const composition = await selectComposition({ ...base, id: "scene" });
    const still = job.still ? job.output : path.join(sounds, `${job.id}.png`);
    await renderStill({ ...base, composition, frame: composition.durationInFrames - 1, output: still });
    if (tight.length > 0) {
      scene = lighter(scene);
      if (scene) continue;
      throw new Error("There are too many words on the screen. Shorten the points, or remove one.");
    }
    if (job.still) return;
    for (let attempt = 1; ; attempt++) {
      const draft = `${job.output}.part.mp4`;
      await renderMedia({
        ...base,
        composition,
        concurrency: Math.max(1, Math.floor(cpus().length / 2)),
        codec: "h264",
        crf: 21,
        audioBitrate: "96k",
        outputLocation: draft,
        onProgress: ({ progress }) => say({ id: job.id, progress: Math.round(progress * 95) }),
      });
      if ((await checkFrames(draft)) <= MAX_JUMP) return renameSync(draft, job.output);
      if (attempt === 2) throw new Error("The picture flickers. Try to make the video again.");
    }
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  const job: Job = JSON.parse(line);
  try {
    await make(job);
    say({ id: job.id, done: true });
  } catch (error) {
    say({ id: job.id, error: error instanceof Error ? error.message : String(error) });
  }
}
if (ready) {
  const { serveUrl, browser } = await ready;
  await browser.close({ silent: true });
  rmSync(serveUrl, { recursive: true, force: true });
}
process.exit();
