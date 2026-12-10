import "server-only";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { Client } from "pg";
import { z } from "zod";
import type { Prisma, StudioJob } from "@/generated/prisma/client";
import type { StudioJobKind } from "@/generated/prisma/enums";
import { db } from "../db";
import { saveRecording, saveVideo } from "../media";
import { autopilotDone, autopilotFailed, isAutopilotJob } from "./autopilot";
import { usesClaude } from "./connections";
import { PRESENTERS, newTopic, type Presenter } from "./draft";
import { keepInFolder } from "./folder";
import { StudioError, download, getVideo, speak, startVideo } from "./heygen";
import { animationInput, instructorInput, queueSteps, voiceInput, type Made } from "./jobs";
import { sceneFromScript } from "./scene";
import { designScene, plan, planInput, type PlanOutput } from "./writer";

// Makes what the admin page asks for, one after the other. It is a process of its own: `scripts/studio-worker.ts`.

const ROOT = process.cwd();
/** Recordings with the moments of their words. The ones that learners hear are in the media folder. */
const VOICES = path.join(ROOT, "storage", "studio", "voices");
const AVA = "en-US-AvaNeural";
const MAX_ATTEMPTS = 3;
const IDLE_MS = 60_000;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Word = { text: string; start: number; end: number };

// ---------- Voices ----------

/** Spellings that make Ava say our words correctly, as in `video/build.ts`. */
const spoken = (text: string) =>
  text
    .replaceAll("Inovaare", "Innov air")
    .replace(/\bCAP(s?)\b/g, "cap$1")
    .replace(/\bLEIE\b/g, "L.E.I.E.")
    .replace(/\bPHI\b/g, "P.H.I.")
    .replace(/\bPOSH\b/g, "posh")
    .replaceAll(" – ", ", ");

async function run(command: string, args: string[], input: string, cwd: string) {
  const child = spawn(command, args, { cwd, stdio: ["pipe", "ignore", "pipe"] });
  let errors = "";
  child.stderr.on("data", (data) => (errors += data));
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  const code = await new Promise((done, fail) => child.on("error", fail).on("close", done));
  if (code !== 0) throw new Error(errors.slice(-600) || `${command} stopped with ${code}`);
}

/** A recording and its words. The same words are only recorded once. */
async function voiceOf(text: string, presenter: Presenter) {
  const name = createHash("sha256").update(`${presenter}|${text}`).digest("hex").slice(0, 32);
  const sound = path.join(VOICES, `${name}.mp3`);
  const times = path.join(VOICES, `${name}.json`);
  const read = async () => ({ sound, words: JSON.parse(await readFile(times, "utf8")) as Word[] });
  const known = await read().catch(() => null);
  if (known) return known;

  mkdirSync(VOICES, { recursive: true });
  if (presenter === "sanal") {
    const { url, words } = await speak(text);
    await writeFile(sound, await download(url));
    await writeFile(times, JSON.stringify(words));
  } else {
    const python = process.env.PYTHON || path.join(ROOT, "storage/voice/bin/python");
    const line = { text: spoken(text), before: null, after: null, file: path.join(VOICES, name) };
    await run(python, ["speak.py", AVA], JSON.stringify([line]), path.join(ROOT, "video"));
  }
  return read();
}

const lengthOf = (words: Word[]) => words.at(-1)!.end + 300;

async function makeVoice(job: StudioJob): Promise<Made> {
  const { text, presenter } = voiceInput.parse(job.input);
  const { sound, words } = await voiceOf(text, presenter);
  return { file: await saveRecording(await readFile(sound)), ms: lengthOf(words) };
}

// ---------- Cartoons ----------

const reply = z.object({
  id: z.string(),
  progress: z.number().optional(),
  done: z.boolean().optional(),
  error: z.string().optional(),
});

/** `video/make.ts`, which stays ready for the next video. */
let studio: ChildProcessWithoutNullStreams | null = null;
let answer: (message: z.infer<typeof reply>) => void = () => {};

function openStudio() {
  if (studio) return studio;
  const child = spawn(process.execPath, ["--import", "tsx", "make.ts"], {
    cwd: path.join(ROOT, "video"),
    stdio: "pipe",
  });
  let last = "";
  child.stderr.on("data", (data) => (last = `${last}${data}`.slice(-600)));
  child.stdin.on("error", () => {});
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (line.startsWith("{")) answer(reply.parse(JSON.parse(line)));
  });
  child.on("close", () => {
    if (studio === child) studio = null;
    answer({ id: "", error: `The video studio stopped. ${last}` });
  });
  child.on("error", (error) => answer({ id: "", error: error.message }));
  return (studio = child);
}

async function makeAnimation(job: StudioJob): Promise<Made> {
  const {
    title,
    script,
    wish,
    scene: chosen,
    presenter,
    label,
    take,
  } = animationInput.parse(job.input);
  const { host } = PRESENTERS[presenter];
  const [{ sound, words }, scene] = await Promise.all([
    voiceOf(script, presenter),
    chosen ??
      (usesClaude()
        ? designScene({ title, script, wish, host, take })
        : sceneFromScript(script, host)),
  ]);
  const folder = await mkdtemp(path.join(tmpdir(), "elevate-"));
  try {
    const output = path.join(folder, "video.mp4");
    await new Promise<void>((done, fail) => {
      answer = (message) => {
        if (message.error) fail(new StudioError(message.error));
        else if (message.done) done();
        else if (message.progress !== undefined) void tell(job.id, message.progress);
      };
      const order = { id: job.id, title, label, scene, words, sound, output };
      openStudio().stdin.write(`${JSON.stringify(order)}\n`);
    });
    return {
      file: await saveVideo(await readFile(output)),
      ms: words.at(-1)!.end + 1200,
      ...(!chosen && { scene }),
    };
  } finally {
    answer = () => {};
    await rm(folder, { recursive: true, force: true });
  }
}

// ---------- The instructor on video ----------

const LONGEST_MS = 60 * 60_000;

async function makeInstructor(job: StudioJob): Promise<Made> {
  const { text, avatar, voice } = instructorInput.parse(job.input);
  let id = job.externalId;
  if (!id) {
    const { url } = await speak(text, true, voice);
    // The same key after a crash, so that HeyGen doesn't start a second one. It is new when the author tries again.
    id = await startVideo(
      url,
      "Inovaare Elevate",
      `${job.id}-${job.createdAt.getTime()}`,
      avatar ? { id: avatar, instructor: !voice } : undefined,
    );
    await db.studioJob.update({ where: { id: job.id }, data: { externalId: id } });
  }
  const start = Date.now();
  for (let busy = 0; ;) {
    const video = await getVideo(id).catch((error) => {
      if (error instanceof StudioError || ++busy > 20) throw error;
      return null;
    });
    if (video?.status === "completed" && video.video_url) {
      const file = await saveVideo(await download(video.video_url));
      return { file, ms: Math.round((video.duration ?? 0) * 1000) || lengthOfText(text) };
    }
    if (video?.status === "failed") {
      throw new StudioError(
        `HeyGen couldn't make the video. ${video.failure_message ?? ""}`.trim(),
      );
    }
    if (Date.now() - start > LONGEST_MS) throw new StudioError("HeyGen took more than an hour.");
    // HeyGen doesn't say how far it is. Most videos take a few minutes.
    await tell(job.id, Math.min(95, Math.round(((Date.now() - start) / 600_000) * 100)));
    await sleep(10_000);
  }
}

const lengthOfText = (text: string) => text.split(/\s+/).length * 400;

// ---------- Work ----------

const tell = (id: string, progress: number) =>
  db.studioJob.updateMany({ where: { id, status: "RUNNING" }, data: { progress } }).catch(() => {});

const MAKERS: Record<StudioJobKind, (job: StudioJob) => Promise<Made | PlanOutput>> = {
  VOICE: makeVoice,
  ANIMATION: makeAnimation,
  INSTRUCTOR: makeInstructor,
  PLAN: (job) => plan(planInput.parse(job.input)),
};

/** Takes the oldest job of these kinds. */
async function take(kinds: StudioJobKind[]): Promise<StudioJob | null> {
  const job = await db.studioJob.findFirst({
    where: { status: "QUEUED", kind: { in: kinds } },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return null;
  const now = new Date();
  const { count } = await db.studioJob.updateMany({
    where: { id: job.id, status: "QUEUED" },
    data: { status: "RUNNING", startedAt: now, beatAt: now, attempts: { increment: 1 } },
  });
  return count ? job : take(kinds);
}

async function work(job: StudioJob) {
  const beat = setInterval(
    () =>
      void db.studioJob
        .updateMany({ where: { id: job.id }, data: { beatAt: new Date() } })
        .catch(() => {}),
    5000,
  );
  const what = `${job.kind} ${job.id}`;
  try {
    const output = await MAKERS[job.kind](job);
    // Only while it is still this worker's: an author may have put in a finished video meanwhile.
    await db.studioJob.updateMany({
      where: { id: job.id, status: "RUNNING" },
      data: {
        status: "DONE",
        progress: 100,
        error: null,
        output: output as Prisma.InputJsonObject,
        finishedAt: new Date(),
      },
    });
    console.log(`${new Date().toISOString()} ${what}: done`);
    // The autopilot puts it in the draft at once, and goes on with the next part.
    if (isAutopilotJob(job)) {
      await autopilotDone(job, output as PlanOutput).catch((error) => {
        console.error(`${new Date().toISOString()} ${what} (autopilot):`, error);
        return autopilotFailed(job, "Claude's answer couldn't be put in the training. Try again.");
      });
    }
    if (job.kind === "PLAN") await madeWalkthrough(job, output as PlanOutput);
    if (job.trainingId) await keepInFolder(job.trainingId);
  } catch (error) {
    console.error(`${new Date().toISOString()} ${what}:`, error);
    // What the author can do something about fails at once. The rest, such as a broken connection, is tried again.
    const known = error instanceof StudioError;
    const again = !known && job.attempts + 1 < MAX_ATTEMPTS;
    if (again) await sleep(5000 * (job.attempts + 1));
    await db.studioJob.updateMany({
      where: { id: job.id, status: "RUNNING" },
      data: again
        ? { status: "QUEUED" }
        : {
            status: "FAILED",
            finishedAt: new Date(),
            error: known
              ? error.message.slice(0, 500)
              : "Something went wrong here. Try again, and look at the worker's log if it stays.",
          },
    });
    if (!again && isAutopilotJob(job)) {
      await autopilotFailed(
        job,
        known ? error.message : "Claude couldn't write a part of it. Try again in a minute.",
      ).catch(() => {});
    }
  } finally {
    clearInterval(beat);
  }
}

/**
 * A walkthrough from Guideflow is ready. With Ava's voice, which is free, its recordings and animated videos are made
 * at once, so that the subsection plays as soon as the author opens it. Sanal's voice costs, so the author asks for those.
 */
async function madeWalkthrough(job: StudioJob, output: PlanOutput) {
  const input = planInput.safeParse(job.input);
  if (!job.trainingId || !job.createdById || !input.success || input.data.for !== "guideflow")
    return;
  if (input.data.presenter !== "ava") return;
  // Steps for a topic are voiced as a section of their own: the voices are found again by what they say.
  const section =
    output.for === "guideflow"
      ? output.section
      : output.for === "topic"
        ? { id: job.id, title: "", topics: [{ ...newTopic(""), steps: output.steps }] }
        : null;
  if (!section) return;
  const draft = { summary: "", presenter: "ava" as const, sections: [section] };
  const { problem } = await queueSteps(
    draft,
    { id: job.trainingId, name: input.data.training },
    null,
    job.createdById,
  ).catch((error) => ({ problem: String(error) }));
  if (problem) console.error(`${new Date().toISOString()} PLAN ${job.id} (videos): ${problem}`);
}

/** Does one thing at a time, until there is nothing left for a while. */
async function lane(kinds: StudioJobKind[], state: { stay: boolean; busy: number; last: number }) {
  // A worker that stays (on a host, `npm run studio:worker`) never stops, however long it waits for work.
  while (state.stay || state.busy > 0 || Date.now() - state.last < IDLE_MS) {
    const job = await take(kinds);
    if (!job) {
      await sleep(1500);
      continue;
    }
    state.busy++;
    await work(job);
    state.busy--;
    state.last = Date.now();
  }
}

/** Works until everything is done. Only one worker runs at a time, and the others stop at once. */
export async function runWorker({ stay = false } = {}) {
  const lock = new Client({ connectionString: process.env.DATABASE_URL });
  await lock.connect();
  // Without the database there is no lock, and another worker may have begun.
  lock.on("error", (error) => {
    console.error(error);
    process.exit(1);
  });
  const { rows } = await lock.query(
    "SELECT pg_try_advisory_lock(hashtext('studio-worker')) AS mine",
  );
  if (!rows[0].mine) return lock.end();

  // Left over from a worker that was stopped.
  await db.studioJob.updateMany({
    where: { status: "RUNNING", attempts: { gte: MAX_ATTEMPTS } },
    data: { status: "FAILED", error: "This stopped several times. Try again." },
  });
  await db.studioJob.updateMany({ where: { status: "RUNNING" }, data: { status: "QUEUED" } });

  const state = { stay, busy: 0, last: Date.now() };
  // Cartoons use the whole processor. The rest mostly waits for others.
  await Promise.all([
    lane(["ANIMATION"], state),
    lane(["VOICE", "PLAN"], state),
    lane(["VOICE", "PLAN"], state),
    lane(["INSTRUCTOR", "PLAN"], state),
    lane(["INSTRUCTOR"], state),
  ]);
  studio?.stdin.end();
  await lock.end();
}
