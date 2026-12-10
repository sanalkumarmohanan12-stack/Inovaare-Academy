import "server-only";
import { mkdir, readFile, rename, rmdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { stepSchema } from "../course-package";
import { db } from "../db";
import { readMedia } from "../media";
import { plainOf } from "../rich-text";
import { unfinished } from "./draft";
import { statesOf } from "./jobs";
import { getTraining, toSection } from "./training";

// Every training made on the admin page is also kept in the Product folder, as the imported ones are:
//   Product/<tile>/Training/0-<slug>/course.json   what is finished, in the format of `npm run course:import`
//                                   /draft.json    the whole draft, also what isn't finished
//                                   /media/        videos, recordings and screenshots, with readable names
// The folder follows the draft: it is written after each save and each finished video. Only files that the app wrote
// there are ever deleted, and a folder that the app didn't make is left alone.

/** "off" turns it off, such as on a host without a lasting disk. */
const ROOT = () => process.env.TRAINING_FOLDER || "Product";
const LIST = ".elevate.json";

type PackageStep = z.input<typeof stepSchema>;

/** A name that every system accepts as a folder or file. */
const safe = (name: string) =>
  name
    .replace(/[/\\:*?"<>|\u0000-\u001f]+/g, "-")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 80) || "Training";

const slugOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50) || "step";

async function writeAtomic(file: string, data: Buffer | string) {
  const part = `${file}.${process.pid}.part`;
  await writeFile(part, data);
  await rename(part, file);
}

const off = () =>
  ROOT() === "off" || Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

/** The slug of a training's course. */
async function courseSlug(training: NonNullable<Awaited<ReturnType<typeof getTraining>>>) {
  const published = training.courseId
    ? await db.course.findUnique({ where: { id: training.courseId }, select: { slug: true } })
    : null;
  return published?.slug ?? training.product.slug;
}

/** Where a training is kept: under its tile's name, and the slug of its course. */
async function folderOf(
  training: NonNullable<Awaited<ReturnType<typeof getTraining>>>,
  name: string,
) {
  const slug = await courseSlug(training);
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    ROOT(),
    safe(name),
    "Training",
    `0-${slug}`,
  );
}

async function write(trainingId: string) {
  if (off()) return;
  const training = await getTraining({ id: trainingId });
  if (!training) return;
  const { draft, product } = training;
  const slug = await courseSlug(training);
  const folder = await folderOf(training, product.name);
  const listed: string[] = await readFile(path.join(folder, LIST), "utf8")
    .then((text) => JSON.parse(text).files)
    .catch(() => null);
  // Someone else's course is there.
  if (!listed && (await stat(path.join(folder, "course.json")).catch(() => null))) {
    console.error(`${folder} wasn't made by the admin page, so it isn't changed.`);
    return;
  }
  await mkdir(path.join(folder, "media"), { recursive: true });

  const states = await statesOf(draft, product.name);
  const wanted = new Set<string>();
  /** Copies a stored file under a readable name, unless it is there already. */
  const copy = async (name: string | null | undefined, as: string) => {
    if (!name) return undefined;
    const relative = `media/${as}${path.extname(name)}`;
    wanted.add(relative);
    const target = path.join(folder, relative);
    const data = await readMedia(name);
    if (!data) return undefined;
    const there = await stat(target).catch(() => null);
    if (there?.size !== data.length) await writeAtomic(target, data);
    return relative;
  };

  let number = 0;
  const modules = [];
  for (const [s, section] of draft.sections.entries()) {
    const lessons = [];
    for (const topic of section.topics) {
      number++;
      const steps: PackageStep[] = [];
      for (const [i, step] of topic.steps.entries()) {
        if (unfinished(step) || states[step.id]?.state !== "ready") continue;
        const made = toSection(step, states[step.id], i + 1);
        const as = `${String(number).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}-${slugOf(plainOf(step.title))}`;
        const { quiz, image, audio, video, poster, target, audioMs, note } = made;
        const packaged: PackageStep = {
          kind: made.kind,
          layout: made.layout,
          title: made.title,
          narration: made.narration,
          bullets: made.bullets,
          ...(note && { note }),
          image: await copy(image, `${as}-screen`),
          audio: await copy(audio, as),
          video: await copy(video, as),
          poster: await copy(poster, `${as}-thumbnail`),
          ...(target.length === 4 && { target: target as [number, number, number, number] }),
          ...(audioMs && { audioMs }),
        };
        if (quiz) {
          const { audio: answer, ...question } = quiz as { audio?: string };
          packaged.quiz = {
            ...question,
            ...(answer && { audio: await copy(answer, `${as}-answer`) }),
          } as PackageStep["quiz"];
        }
        if (stepSchema.safeParse(packaged).success) steps.push(packaged);
      }
      if (steps.length === 0) continue;
      lessons.push({
        slug: topic.id,
        title: topic.title.trim() || `Topic ${number}`,
        ...(topic.role?.trim() && { role: topic.role.trim() }),
        summary: topic.summary.trim() || topic.title.trim() || `Topic ${number}`,
        ...(topic.passMark && steps.some((st) => st.quiz) && { passMark: topic.passMark }),
        steps,
      });
    }
    if (lessons.length > 0) {
      modules.push({ title: section.title.trim() || `Section ${s + 1}`, lessons });
    }
  }

  const course = {
    product: product.slug,
    instructor: draft.presenter,
    slug,
    kind: "INTRODUCTION",
    title: product.name,
    summary: draft.summary.trim() || product.name,
    order: 0,
    published: training.course?.published ?? false,
    modules,
  };
  await writeAtomic(path.join(folder, "draft.json"), JSON.stringify(draft, null, 2));
  wanted.add("draft.json");
  if (modules.length > 0) {
    await writeAtomic(path.join(folder, "course.json"), JSON.stringify(course, null, 2));
    wanted.add("course.json");
  }
  // What the app wrote before, and isn't part of the training any more.
  for (const old of listed ?? []) {
    if (!wanted.has(old) && !old.includes(".."))
      await unlink(path.join(folder, old)).catch(() => {});
  }
  await writeAtomic(path.join(folder, LIST), JSON.stringify({ files: [...wanted] }, null, 2));
}

/**
 * After its tile is renamed, moves the training's folder to the tile's new name, so that it isn't kept twice. Only a
 * folder the app made is moved, never onto another one, and only folders left empty behind it are removed.
 */
export async function moveFolder(trainingId: string, oldName: string) {
  if (off()) return;
  await busy.get(trainingId)?.done;
  const training = await getTraining({ id: trainingId });
  if (!training) return;
  const from = await folderOf(training, oldName);
  const to = await folderOf(training, training.product.name);
  const made = await stat(path.join(from, LIST)).catch(() => null);
  if (from !== to && made && !(await stat(to).catch(() => null))) {
    try {
      await mkdir(path.dirname(to), { recursive: true });
      await rename(from, to);
      await rmdir(path.dirname(from)).catch(() => {});
      await rmdir(path.dirname(path.dirname(from))).catch(() => {});
    } catch (error) {
      console.error("The training's folder couldn't be moved:", error);
    }
  }
  return keepInFolder(trainingId);
}

/** Writing, and whether it has to be written again afterwards, for each training. */
const busy = new Map<string, { again: boolean; done: Promise<void> }>();

/** Brings the training's folder in line with it. Calls that come while it is writing are done together, afterwards. */
export function keepInFolder(trainingId: string): Promise<void> {
  const running = busy.get(trainingId);
  if (running) {
    running.again = true;
    return running.done;
  }
  const entry = { again: false, done: Promise.resolve() };
  entry.done = (async () => {
    do {
      entry.again = false;
      await write(trainingId).catch((error) =>
        console.error("The training's folder couldn't be written:", error),
      );
    } while (entry.again);
    busy.delete(trainingId);
  })();
  busy.set(trainingId, entry);
  return entry.done;
}
