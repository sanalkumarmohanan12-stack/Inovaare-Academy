import "server-only";
import { z } from "zod";
import { Prisma, type StudioJob } from "@/generated/prisma/client";
import { db } from "../db";
import { draftSchema, PRESENTERS, topicsOf, type Draft } from "./draft";
import { queueSteps, startWorker } from "./jobs";
import { withPlan } from "./plans";
import type { PlanInput, PlanOutput } from "./writer";

// The autopilot: Claude builds a whole training from the author's master prompt. It plans the sections and topics,
// writes every topic, writes the final assessment, and makes the animated videos if the author asked for them. The
// worker does it, so it goes on when the author's page is closed. Everything lands in the draft, which the author
// checks and publishes as usual.

/** Where the final assessment's question job is kept, in place of a topic. */
export const ASSESSMENT_JOB = "assessment";

const STAGES = ["outline", "topics", "assessment", "videos", "done", "failed", "stopped"] as const;
type Stage = (typeof STAGES)[number];

export const autopilotSchema = z.object({
  prompt: z.string(),
  /** Make the animated videos once everything is written. Only with Ava's voice, which is free. */
  videos: z.boolean(),
  stage: z.enum(STAGES),
  error: z.string().nullable(),
  /** Who started it. Their name is on the jobs. */
  by: z.string(),
  startedAt: z.string(),
});
export type Autopilot = z.infer<typeof autopilotSchema>;

const ACTIVE: Stage[] = ["outline", "topics", "assessment", "videos"];
export const PROMPT_MAX = 60_000;

/** Jobs of the autopilot are kept apart from what the author asked for on the page. */
const AUTO = { input: { path: ["auto"], equals: true } } satisfies Prisma.StudioJobWhereInput;

const parse = (value: unknown) => {
  const parsed = autopilotSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

/** The topics that Claude writes: not those of the Product Walkthrough, which are screenshots. */
const writable = (draft: Draft) =>
  draft.sections.filter((s) => !s.walkthrough).flatMap((s) => s.topics.map((t) => ({ s, t })));

/** What Claude needs to write one topic. Also used when the author asks for one topic on the page. */
export function topicInput(
  draft: Draft,
  training: string,
  topicId: string,
  brief: string,
): Extract<PlanInput, { for: "topic" }> | null {
  const topics = topicsOf(draft);
  const topic = topics.find((t) => t.id === topicId);
  const section = draft.sections.find((s) => s.topics.some((t) => t.id === topicId));
  if (!topic || !section) return null;
  const input: Extract<PlanInput, { for: "topic" }> = {
    for: "topic",
    training,
    section: section.title,
    title: topic.title,
    brief,
    others: topics
      .filter((t) => t.id !== topicId)
      .map((t) => t.title)
      .filter(Boolean),
    first: topics[0].id === topicId,
    assessment: /assessment|final test|exam/i.test(topic.title),
    host: PRESENTERS[draft.presenter].host,
  };
  // The final questions are about what the other topics teach.
  if (input.assessment) {
    input.brief = `${brief}\n\nWhat the training teaches:\n${taughtIn(draft, topicId)}`.slice(
      0,
      100_000,
    );
  }
  return input;
}

/** What the topics teach, for questions about all of them. */
function taughtIn(draft: Draft, except?: string) {
  return topicsOf(draft)
    .filter((t) => t.id !== except)
    .map((t) =>
      [t.title, ...t.steps.map((s) => s.script), t.steps.length ? "" : t.brief].join("\n"),
    )
    .join("\n\n")
    .slice(0, 100_000);
}

/** Changes the draft of a training, also while the author saves theirs. */
async function changeDraft(
  tx: Prisma.TransactionClient,
  trainingId: string,
  edit: (draft: Draft) => Draft,
) {
  const training = await tx.training.findUniqueOrThrow({
    where: { id: trainingId },
    select: { draft: true },
  });
  const draft = draftSchema.parse(edit(draftSchema.parse(training.draft)));
  await tx.training.update({
    where: { id: trainingId },
    data: { draft: draft as Prisma.InputJsonObject, version: { increment: 1 } },
  });
  return draft;
}

/** One change of the autopilot at a time, so that two jobs that end together don't both go on. */
async function locked<T>(trainingId: string, work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`autopilot:${trainingId}`}))`;
      return work(tx);
    },
    { timeout: 20_000 },
  );
}

const setStage = (
  tx: Prisma.TransactionClient,
  trainingId: string,
  autopilot: Autopilot,
  stage: Stage,
  error: string | null = null,
) =>
  tx.training.update({
    where: { id: trainingId },
    data: { autopilot: { ...autopilot, stage, error } },
  });

function newJob(
  tx: Prisma.TransactionClient,
  trainingId: string,
  topicId: string | null,
  input: PlanInput,
  by: string,
) {
  return tx.studioJob.create({
    data: {
      id: `plan-${crypto.randomUUID()}`,
      kind: "PLAN",
      trainingId,
      topicId,
      input: { ...input, auto: true },
      createdById: by,
    },
  });
}

/**
 * Takes the next step, from what the draft has: the outline, the empty topics, the final assessment, then the videos.
 * Nothing happens while one of its jobs is still waiting or working.
 */
async function advance(trainingId: string) {
  const videos = await locked(trainingId, async (tx) => {
    const training = await tx.training.findUniqueOrThrow({
      where: { id: trainingId },
      include: { product: { select: { name: true } } },
    });
    const autopilot = parse(training.autopilot);
    if (!autopilot || !ACTIVE.includes(autopilot.stage) || autopilot.stage === "videos") return;
    const busy = await tx.studioJob.count({
      where: { trainingId, kind: "PLAN", status: { in: ["QUEUED", "RUNNING"] }, ...AUTO },
    });
    if (busy > 0) return;
    const draft = draftSchema.parse(training.draft);
    const name = training.product.name;
    const { by } = autopilot;

    if (topicsOf(draft).length === 0) {
      await newJob(
        tx,
        trainingId,
        null,
        { for: "outline", training: name, about: autopilot.prompt, auto: true },
        by,
      );
      await setStage(tx, trainingId, autopilot, "outline");
      return;
    }
    const empty = writable(draft).filter(({ t }) => t.steps.length === 0 && t.title.trim());
    if (empty.length > 0) {
      // In order, so that the first topics are ready first.
      for (const { t } of empty) {
        const brief = [
          t.brief || "Write what this topic needs.",
          `The author's wishes for the whole training:\n${autopilot.prompt.slice(0, 20_000)}`,
        ].join("\n\n");
        const input = topicInput(draft, name, t.id, brief);
        if (input) await newJob(tx, trainingId, t.id, input, by);
      }
      await setStage(tx, trainingId, autopilot, "topics");
      return;
    }
    if (!draft.assessment?.questions.length) {
      await newJob(
        tx,
        trainingId,
        ASSESSMENT_JOB,
        {
          for: "assessment",
          training: name,
          about: autopilot.prompt,
          taught: taughtIn(draft),
          auto: true,
        },
        by,
      );
      await setStage(tx, trainingId, autopilot, "assessment");
      return;
    }
    // Sanal's voice costs HeyGen credit, so its videos are only made when the author says so on the page.
    if (autopilot.videos && draft.presenter === "ava") {
      await setStage(tx, trainingId, autopilot, "videos");
      return { draft, name, by };
    }
    await setStage(tx, trainingId, autopilot, "done");
  });
  if (videos) {
    const { problem } = await queueSteps(
      videos.draft,
      { id: trainingId, name: videos.name },
      null,
      videos.by,
    );
    if (problem) await failed(trainingId, problem);
  }
}

/** Stops the autopilot with a message for the author. What is written stays in the draft. */
async function failed(trainingId: string, error: string) {
  await locked(trainingId, async (tx) => {
    const training = await tx.training.findUnique({ where: { id: trainingId } });
    const autopilot = parse(training?.autopilot);
    if (!autopilot || !ACTIVE.includes(autopilot.stage)) return;
    await setStage(tx, trainingId, autopilot, "failed", error.slice(0, 500));
  });
}

/** Starts the autopilot on a training. Topics that are written already stay as they are. */
export async function startAutopilot(
  trainingId: string,
  prompt: string,
  videos: boolean,
  by: string,
): Promise<string | null> {
  const text = prompt.trim().slice(0, PROMPT_MAX);
  if (text.length < 20)
    return "Write a little more: what the training is about, and who it is for.";
  const training = await db.training.findUniqueOrThrow({ where: { id: trainingId } });
  const running = parse(training.autopilot);
  if (running && ACTIVE.includes(running.stage)) return "Claude is building this training already.";
  const autopilot: Autopilot = {
    prompt: text,
    videos,
    stage: "outline",
    error: null,
    by,
    startedAt: new Date().toISOString(),
  };
  // What was asked for on the page before isn't wanted any more.
  await db.studioJob.updateMany({
    where: { trainingId, kind: "PLAN", used: false },
    data: { used: true },
  });
  await db.training.update({ where: { id: trainingId }, data: { autopilot } });
  await advance(trainingId);
  await startWorker();
  return null;
}

/** Goes on after a stop or a failure, with what is still missing. */
export async function resumeAutopilot(trainingId: string) {
  const training = await db.training.findUniqueOrThrow({ where: { id: trainingId } });
  const autopilot = parse(training.autopilot);
  if (!autopilot || ACTIVE.includes(autopilot.stage)) return;
  await db.training.update({
    where: { id: trainingId },
    data: { autopilot: { ...autopilot, stage: "outline", error: null } },
  });
  await advance(trainingId);
  await startWorker();
}

/** Takes back the jobs that haven't begun. The one that is working finishes, and its work is kept. */
export async function stopAutopilot(trainingId: string) {
  await locked(trainingId, async (tx) => {
    const training = await tx.training.findUniqueOrThrow({ where: { id: trainingId } });
    const autopilot = parse(training.autopilot);
    if (!autopilot || !ACTIVE.includes(autopilot.stage)) return;
    await tx.studioJob.deleteMany({ where: { trainingId, status: "QUEUED" } });
    await setStage(tx, trainingId, autopilot, "stopped");
  });
}

/** The author has read the result. */
export const closeAutopilot = (trainingId: string) =>
  db.training.update({ where: { id: trainingId }, data: { autopilot: Prisma.DbNull } });

/** Called by the worker when one of the autopilot's jobs is done. */
export async function autopilotDone(job: StudioJob, output: PlanOutput) {
  if (!job.trainingId) return;
  const trainingId = job.trainingId;
  if (output.for === "topic" && output.steps.length === 0) {
    await db.studioJob.update({ where: { id: job.id }, data: { used: true } });
    return failed(trainingId, "Claude wrote nothing for a topic. Try again.");
  }
  await locked(trainingId, async (tx) => {
    await changeDraft(tx, trainingId, (draft) => withPlan(draft, { topicId: job.topicId, output }));
    await tx.studioJob.update({ where: { id: job.id }, data: { used: true } });
  });
  await advance(trainingId);
}

/** Called by the worker when one of the autopilot's jobs has failed for good. */
export async function autopilotFailed(job: StudioJob, error: string) {
  if (!job.trainingId) return;
  await db.studioJob.update({ where: { id: job.id }, data: { used: true } });
  await failed(job.trainingId, error);
}

export const isAutopilotJob = (job: StudioJob) =>
  job.kind === "PLAN" && (job.input as { auto?: unknown } | null)?.auto === true;

type Part = "waiting" | "working" | "done" | "failed";

/** How far the autopilot is, for the author's page. */
export type AutopilotView = {
  stage: Stage;
  error: string | null;
  videos: boolean;
  prompt: string;
  outline: Part;
  topics: { id: string; title: string; state: Part }[];
  assessment: Part;
  /** Videos and recordings that are still being made. */
  videosLeft: number;
};

export async function autopilotView(training: {
  id: string;
  draft: Draft;
  autopilot: unknown;
}): Promise<AutopilotView | null> {
  const autopilot = parse(training.autopilot);
  if (!autopilot) return null;
  const { draft } = training;
  const [jobs, videosLeft] = await Promise.all([
    db.studioJob.findMany({
      where: {
        trainingId: training.id,
        kind: "PLAN",
        createdAt: { gte: new Date(autopilot.startedAt) },
        ...AUTO,
      },
      select: { topicId: true, status: true },
      orderBy: { createdAt: "asc" },
    }),
    db.studioJob.count({
      where: {
        trainingId: training.id,
        kind: { not: "PLAN" },
        status: { in: ["QUEUED", "RUNNING"] },
      },
    }),
  ]);
  let { stage } = autopilot;
  if (stage === "videos" && videosLeft === 0) {
    stage = "done";
    await db.training.update({
      where: { id: training.id },
      data: { autopilot: { ...autopilot, stage } },
    });
  }
  const partOf = (topicId: string | null, done: boolean): Part => {
    if (done) return "done";
    const job = jobs.findLast((j) => j.topicId === topicId);
    if (!job) return "waiting";
    return job.status === "RUNNING"
      ? "working"
      : job.status === "FAILED"
        ? "failed"
        : job.status === "DONE"
          ? "done"
          : "waiting";
  };
  return {
    stage,
    error: autopilot.error,
    videos: autopilot.videos && draft.presenter === "ava",
    prompt: autopilot.prompt.slice(0, 400),
    outline: partOf(null, topicsOf(draft).length > 0),
    topics: writable(draft).map(({ t }) => ({
      id: t.id,
      title: t.title,
      state: partOf(t.id, t.steps.length > 0),
    })),
    assessment: partOf(ASSESSMENT_JOB, Boolean(draft.assessment?.questions.length)),
    videosLeft,
  };
}
