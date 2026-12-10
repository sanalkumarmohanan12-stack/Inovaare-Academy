import "server-only";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, mkdirSync, openSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { StudioJobKind } from "@/generated/prisma/enums";
import { db } from "../db";
import { plainOf } from "../rich-text";
import { heyGenMinutes, usesHeyGenVideo, usesHeyGenVoice } from "./connections";
import {
  secondsOf,
  stepsOf,
  unfinished,
  type Draft,
  type DraftStep,
  type Presenter,
} from "./draft";
import { simpleSceneSchema } from "./scene";

/** Change this when the same step should look or sound different from now on. Finished videos stay as they are. */
const EDITION = 1;

export const animationInput = z.object({
  title: z.string(),
  script: z.string(),
  wish: z.string(),
  scene: simpleSceneSchema.nullable(),
  presenter: z.enum(["ava", "sanal"]),
  label: z.tuple([z.string(), z.string()]),
  take: z.number(),
});
export const voiceInput = z.object({ text: z.string(), presenter: z.enum(["ava", "sanal"]) });
export const instructorInput = z.object({
  text: z.string(),
  take: z.number(),
  /** A look chosen in the editor. Missing for the approved look, so finished videos stay as they are. */
  avatar: z.string().optional(),
  /** The chosen look's own voice. Missing for the instructor's own looks. */
  voice: z.string().optional(),
});

export const madeSchema = z.object({
  file: z.string(),
  ms: z.number(),
  /** The scene that Claude designed. */
  scene: simpleSceneSchema.optional(),
});
export type Made = z.infer<typeof madeSchema>;

export type Need = {
  stepId: string;
  /** A question has two recordings. */
  part: "main" | "because";
  key: string;
  kind: Exclude<StudioJobKind, "PLAN">;
  input: Prisma.InputJsonObject;
  /** Which service has to be paid for it. */
  paid: boolean;
};

type Place = { training: string; section: string };

/** What has to be made for a step. Its key changes when something in it changes that can be seen or heard. */
export function needsOf(step: DraftStep, presenter: Presenter, place: Place): Need[] {
  const need = (
    kind: Need["kind"],
    input: Prisma.InputJsonObject,
    part: Need["part"] = "main",
  ): Need => ({
    stepId: step.id,
    part,
    kind,
    input,
    key: createHash("sha256")
      .update(JSON.stringify([EDITION, kind, input]))
      .digest("hex")
      .slice(0, 32),
    paid: kind === "INSTRUCTOR" || presenter === "sanal",
  });
  const voice = (text: string, part?: Need["part"]) =>
    need("VOICE", { text: text.trim(), presenter }, part);
  switch (step.type) {
    case "animation":
      return [
        need("ANIMATION", {
          // Formatting the title doesn't make another video.
          title: plainOf(step.title).trim(),
          script: step.script.trim(),
          // The wish is only for the designer.
          wish: step.scene ? "" : step.wish.trim(),
          scene: step.scene,
          presenter,
          label: step.scene?.look === "opening" ? [place.training, place.section] : ["", ""],
          take: step.take,
        }),
      ];
    case "instructor":
      return [
        need("INSTRUCTOR", {
          text: step.script.trim(),
          take: step.take,
          // Choosing the approved look again doesn't make a new video.
          ...(step.avatar &&
            (step.avatar.id !== process.env.HEYGEN_AVATAR_ID || step.avatar.voice) && {
              avatar: step.avatar.id,
              ...(step.avatar.voice && { voice: step.avatar.voice }),
            }),
        }),
      ];
    case "screen":
      return [voice(step.script)];
    case "question":
      return [voice(step.script), voice(step.because, "because")];
    case "video":
      return [];
  }
}

export const needsOfDraft = (draft: Draft, training: string) =>
  draft.sections.flatMap((section) =>
    section.topics
      .flatMap((t) => t.steps)
      .filter((s) => !unfinished(s))
      .flatMap((s) => needsOf(s, draft.presenter, { training, section: section.title })),
  );

export type StepState = {
  /** "open": it has to be made. */
  state: "open" | "waiting" | "working" | "failed" | "ready";
  progress: number;
  error: string | null;
  file: string | null;
  because: string | null;
  ms: number | null;
  /** What Claude put on the screen, if the author hasn't chosen it. */
  scene: Made["scene"] | null;
};

const IN_USE = { QUEUED: "waiting", RUNNING: "working", FAILED: "failed", DONE: "ready" } as const;

/** How far every finished step of a draft is, by its ID. Unfinished steps aren't in it. */
export async function statesOf(draft: Draft, training: string) {
  const needs = needsOfDraft(draft, training);
  const jobs = new Map(
    (
      await db.studioJob.findMany({
        where: { id: { in: needs.map((n) => n.key) } },
        select: { id: true, status: true, progress: true, error: true, output: true },
      })
    ).map((j) => [j.id, j]),
  );
  const states: Record<string, StepState> = {};
  for (const step of stepsOf(draft)) {
    if (unfinished(step)) continue;
    if (step.type === "video") {
      const { name, ms } = step.video!;
      states[step.id] = { ...READY, file: name, ms };
      continue;
    }
    const own = needs.filter((n) => n.stepId === step.id);
    const parts = own.map(({ key, part }) => {
      const job = jobs.get(key);
      const made = job?.status === "DONE" ? madeSchema.parse(job.output) : null;
      return { part, job, made, state: job ? IN_USE[job.status] : ("open" as const) };
    });
    const worst = (["failed", "open", "working", "waiting", "ready"] as const).find((s) =>
      parts.some((p) => p.state === s),
    )!;
    const main = parts.find((p) => p.part === "main")!;
    states[step.id] = {
      state: worst,
      progress: main.job?.progress ?? 0,
      error: parts.find((p) => p.job?.error)?.job?.error ?? null,
      file: main.made?.file ?? null,
      because: parts.find((p) => p.part === "because")?.made?.file ?? null,
      ms: main.made?.ms ?? null,
      scene: main.made?.scene ?? null,
    };
  }
  return states;
}

const READY: StepState = {
  state: "ready",
  progress: 100,
  error: null,
  file: null,
  because: null,
  ms: null,
  scene: null,
};

/** Minutes of instructor video of this month, with those that are still to come. */
async function minutesThisMonth() {
  const now = new Date();
  const jobs = await db.studioJob.findMany({
    where: {
      kind: "INSTRUCTOR",
      createdAt: { gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth())) },
      // One that failed before HeyGen started it was free.
      NOT: { status: "FAILED", externalId: null },
    },
    select: { input: true, output: true },
  });
  return jobs.reduce((sum, { input, output }) => {
    const ms = output
      ? madeSchema.parse(output).ms
      : secondsOf(instructorInput.parse(input).text) * 1000;
    return sum + ms / 60_000;
  }, 0);
}

/** Has the worker make what is missing. Returns what can't be made, for the author. */
export async function queueSteps(
  draft: Draft,
  training: { id: string; name: string },
  stepIds: string[] | null,
  userId: string,
): Promise<{ queued: number; problem: string | null }> {
  const needs = needsOfDraft(draft, training.name).filter(
    (n) => !stepIds || stepIds.includes(n.stepId),
  );
  const known = new Map(
    (
      await db.studioJob.findMany({
        where: { id: { in: needs.map((n) => n.key) } },
        select: { id: true, status: true },
      })
    ).map((j) => [j.id, j.status]),
  );
  const missing = needs
    .filter((n) => !known.has(n.key) || known.get(n.key) === "FAILED")
    .filter((n, i, all) => all.findIndex((m) => m.key === n.key) === i);

  const videos = missing.filter((n) => n.kind === "INSTRUCTOR");
  if (videos.length > 0 && !usesHeyGenVideo()) {
    return { queued: 0, problem: "Instructor videos need HeyGen, which isn't connected yet." };
  }
  if (missing.some((n) => n.kind !== "INSTRUCTOR" && n.paid) && !usesHeyGenVoice()) {
    return { queued: 0, problem: "Sanal's voice needs HeyGen, which isn't connected yet." };
  }
  if (videos.length > 0) {
    const asked =
      videos.reduce((s, n) => s + secondsOf(instructorInput.parse(n.input).text), 0) / 60;
    const used = await minutesThisMonth();
    if (used + asked > heyGenMinutes()) {
      return {
        queued: 0,
        problem: `That's more instructor video than the limit of ${heyGenMinutes()} minutes a month. ${Math.max(0, Math.floor(heyGenMinutes() - used))} are left.`,
      };
    }
  }

  // Recordings are quick, so they come first.
  const order = { VOICE: 0, INSTRUCTOR: 1, ANIMATION: 2 };
  const start = Date.now();
  missing.sort((a, b) => order[a.kind] - order[b.kind]);
  for (const [i, { key, kind, input }] of missing.entries()) {
    const fresh = {
      status: "QUEUED",
      error: null,
      progress: 0,
      attempts: 0,
      finishedAt: null,
      createdAt: new Date(start + i),
    } as const;
    await db.studioJob.upsert({
      where: { id: key },
      create: { id: key, kind, input, trainingId: training.id, createdById: userId, ...fresh },
      // HeyGen may have failed on the old one, so it gets a new one.
      update: { ...fresh, externalId: null },
    });
  }
  if (missing.length > 0) await startWorker();
  return { queued: missing.length, problem: null };
}

const STALE_MS = 20_000;

/**
 * Starts the worker as a process of its own, because making videos takes minutes and much of the processor. It stops by
 * itself when there is nothing to do, and a second one stops at once. On a host without processes, set
 * STUDIO_WORKER=external and run `npm run studio:worker` elsewhere.
 */
export async function startWorker() {
  if (process.env.STUDIO_WORKER === "external") return;
  const busy = await db.studioJob.count({
    where: { status: "RUNNING", beatAt: { gt: new Date(Date.now() - STALE_MS) } },
  });
  if (busy > 0) return;
  const root = /* turbopackIgnore: true */ process.cwd();
  const folder = path.join(root, "storage", "studio");
  mkdirSync(folder, { recursive: true });
  const log = openSync(path.join(folder, "worker.log"), "a");
  spawn(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", path.join("scripts", "studio-worker.ts")],
    { cwd: root, detached: true, stdio: ["ignore", log, log] },
  )
    .on("error", (error) => console.error("The studio worker doesn't start:", error))
    .unref();
  closeSync(log);
}

/** Called while someone is looking. Starts the worker again if it stopped with work left. */
export async function keepWorking(trainingId: string) {
  const left = await db.studioJob.count({
    where: { trainingId, status: { in: ["QUEUED", "RUNNING"] } },
  });
  if (left > 0) await startWorker();
  return left;
}

/** Takes back what hasn't begun. */
export const stopWaiting = (trainingId: string) =>
  db.studioJob.deleteMany({ where: { trainingId, status: "QUEUED" } });
