"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { COVER_IDS } from "@/lib/covers";
import { db } from "@/lib/db";
import { ICON_LIBRARY } from "@/lib/icon-library";
import { answerSchema, isRight, quizSchema, solutionOf, tryAgain, type Marked } from "@/lib/quiz";
import { requireAdmin } from "@/lib/session";
import { usesClaude, usesHeyGenVoice } from "@/lib/studio/connections";
import { draftSchema, emptyDraft, lessonTopicsOf, topicsOf, PRESENTERS } from "@/lib/studio/draft";
import { keepInFolder, moveFolder } from "@/lib/studio/folder";
import { queueSteps, startWorker, statesOf, stopWaiting } from "@/lib/studio/jobs";
import { getTraining, lostProgress, publish, toSection, type Problem } from "@/lib/studio/training";
import { StudioError } from "@/lib/studio/heygen";
import { writeVideo, type PlanInput } from "@/lib/studio/writer";

// Everything here only works on trainings that were made on the admin page. `getTraining` doesn't find imported ones,
// and a tile with imported courses never gets a training.

const idSchema = z.string().min(1).max(60);

async function find(trainingId: string) {
  const user = await requireAdmin();
  const training = await getTraining({ id: idSchema.parse(trainingId) });
  if (!training) throw new Error("Training not found");
  return { user, training };
}

/** Learners' pages that show the library, a product or its topics. */
function refresh() {
  revalidatePath("/welcome");
  revalidatePath("/products/[slug]", "layout");
  revalidatePath("/admin");
}

const tileSchema = z.object({
  name: z.string().trim().min(2, "Give it a name").max(60, "That name is too long"),
  section: z.enum(["COMPLIANCE", "PRODUCT"]),
  cover: z.enum(COVER_IDS),
  icon: z.enum(ICON_LIBRARY.map((i) => i.id) as [string, ...string[]]),
});

/** Adds a tile. Learners don't see it until its training is published. */
export async function createTile(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const parsed = tileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const { name, section, icon, cover } = parsed.data;
  const base =
    name
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "training";
  const taken = await db.product.findMany({
    where: { OR: [{ name: { equals: name, mode: "insensitive" } }, { slug: base }] },
  });
  if (taken.length > 0) return "There is a tile with this name already";
  const last = await db.product.aggregate({ where: { section }, _max: { order: true } });
  const { training } = await db.product.create({
    include: { training: { select: { id: true } } },
    data: {
      name,
      section,
      icon,
      cover,
      slug: base,
      hidden: true,
      order: (last._max.order ?? 0) + 1,
      training: {
        create: { draft: emptyDraft(section === "PRODUCT" && usesHeyGenVoice() ? "sanal" : "ava") },
      },
    },
  });
  if (training) after(() => keepInFolder(training.id));
  redirect(`/admin/${base}`);
}

/** Begins a training for a tile that is empty. */
export async function startTraining(slug: string) {
  await requireAdmin();
  const product = await db.product.findUnique({
    where: { slug: idSchema.parse(slug) },
    include: { training: true, _count: { select: { courses: true } } },
  });
  if (!product) throw new Error("Tile not found");
  if (!product.training) {
    if (product._count.courses > 0) throw new Error("This training wasn't made here");
    await db.training.create({
      data: {
        productId: product.id,
        draft: emptyDraft(product.section === "PRODUCT" && usesHeyGenVoice() ? "sanal" : "ava"),
      },
    });
  }
  redirect(`/admin/${slug}`);
}

/** Saves the draft, unless someone else has saved it in the meantime. Returns the new version. */
export async function saveDraft(trainingId: string, version: number, draft: unknown) {
  const user = await requireAdmin();
  const { count } = await db.training.updateMany({
    where: { id: idSchema.parse(trainingId), version: z.number().int().parse(version) },
    data: { draft: draftSchema.parse(draft), version: { increment: 1 }, updatedById: user.id },
  });
  if (count) after(() => keepInFolder(trainingId));
  return count ? version + 1 : null;
}

/** Makes the videos and recordings of these steps, or of all that are missing. */
export async function makeSteps(trainingId: string, stepIds: string[] | null) {
  const { user, training } = await find(trainingId);
  return queueSteps(
    training.draft,
    { id: training.id, name: training.product.name },
    z.array(idSchema).max(500).nullable().parse(stepIds),
    user.id,
  );
}

export async function stopMaking(trainingId: string) {
  const { training } = await find(trainingId);
  await stopWaiting(training.id);
}

/** Asks Claude for sections and topics, or for the steps of a topic. The answer comes with the state of the training. */
export async function askClaude(trainingId: string, topicId: string | null, about: string) {
  const { user, training } = await find(trainingId);
  if (!usesClaude()) return "Claude isn't connected yet.";
  const { draft, product } = training;
  const text = z.string().trim().max(60_000).parse(about);
  let input: PlanInput;
  if (topicId === null) {
    if (text.length < 10) return "Describe the training in a sentence or two.";
    input = { for: "outline", training: product.name, about: text };
  } else {
    const topics = topicsOf(draft);
    const topic = topics.find((t) => t.id === topicId);
    const section = draft.sections.find((s) => s.topics.some((t) => t.id === topicId));
    if (!topic || !section) return "This topic isn't there any more.";
    if (!topic.title.trim()) return "Give the topic a name first.";
    input = {
      for: "topic",
      training: product.name,
      section: section.title,
      title: topic.title,
      brief: text,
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
      const taught = topics
        .filter((t) => t.id !== topicId)
        .map((t) =>
          [t.title, ...t.steps.map((s) => s.script), t.steps.length ? "" : t.brief].join("\n"),
        );
      input.brief = `${text}\n\nWhat the training teaches:\n${taught.join("\n\n")}`.slice(
        0,
        100_000,
      );
    }
  }
  const waiting = await db.studioJob.count({
    where: { trainingId, topicId, kind: "PLAN", status: { in: ["QUEUED", "RUNNING"] } },
  });
  if (waiting > 0) return null;
  // What was asked for before and never arrived in the draft isn't wanted any more.
  await db.studioJob.updateMany({
    where: { trainingId, topicId, kind: "PLAN", used: false },
    data: { used: true },
  });
  await db.studioJob.create({
    data: {
      id: `plan-${crypto.randomUUID()}`,
      kind: "PLAN",
      trainingId,
      topicId,
      input,
      createdById: user.id,
    },
  });
  await startWorker();
  return null;
}

/** Claude writes one animated video from the author's description. The author's page puts it in the step. */
export async function writeAnimation(trainingId: string, prompt: string) {
  const { training } = await find(trainingId);
  if (!usesClaude()) return { problem: "Claude isn't connected yet." };
  const text = z.string().trim().max(4000).parse(prompt);
  if (text.length < 10) return { problem: "Describe the video in a sentence or two." };
  try {
    const video = await writeVideo({
      training: training.product.name,
      prompt: text,
      host: PRESENTERS[training.draft.presenter].host,
    });
    return { video };
  } catch (error) {
    if (error instanceof StudioError) return { problem: error.message };
    console.error("Claude couldn't write the video:", error);
    return { problem: "Claude can't be reached right now. Try again in a minute." };
  }
}

/** The author has Claude's answer in the draft, or has put it away. */
export async function usedPlan(trainingId: string, planId: string) {
  const { training } = await find(trainingId);
  await db.studioJob.updateMany({
    where: { id: idSchema.parse(planId), trainingId: training.id, kind: "PLAN" },
    data: { used: true },
  });
}

export type PublishAnswer =
  | { state: "published" }
  | { state: "problems"; problems: Problem[] }
  /** Publishing would delete the records of people who completed these topics. */
  | { state: "sure"; lost: { title: string; people: number }[] };

export async function publishTraining(trainingId: string, sure: boolean): Promise<PublishAnswer> {
  const { user, training } = await find(trainingId);
  if (!sure) {
    const lost = await lostProgress(training);
    if (lost.length > 0) return { state: "sure", lost };
  }
  const problems = await publish(training, user.id);
  if (problems.length > 0) return { state: "problems", problems };
  after(() => keepInFolder(training.id));
  refresh();
  return { state: "published" };
}

/**
 * Takes a tile out of the library, or puts it back. Nothing of it is deleted: its courses, learners' progress and
 * certificates stay, and it stays on the admin page. It works for every tile, also those that were imported.
 */
export async function setDisabled(productId: string, disabled: boolean) {
  await requireAdmin();
  await db.product.update({
    where: { id: idSchema.parse(productId) },
    data: { disabled: z.boolean().parse(disabled) },
  });
  refresh();
  revalidatePath("/dashboard");
}

const lookSchema = z.object({
  cover: z.enum(COVER_IDS),
  icon: z.enum(ICON_LIBRARY.map((i) => i.id) as [string, ...string[]]),
});

/**
 * A tile's name, as learners see it in the library, on its pages and on new certificates. Its address stays the same,
 * so links keep working. Certificates given already keep the name they were given with.
 */
export async function renameTile(productId: string, name: string): Promise<string | null> {
  await requireAdmin();
  const parsed = tileSchema.shape.name.safeParse(name);
  if (!parsed.success) return parsed.error.issues[0].message;
  const product = await db.product.findUnique({
    where: { id: idSchema.parse(productId) },
    select: { id: true, name: true, training: { select: { id: true } } },
  });
  if (!product) return "This tile isn't there any more";
  if (product.name === parsed.data) return null;
  const taken = await db.product.findFirst({
    where: { id: { not: product.id }, name: { equals: parsed.data, mode: "insensitive" } },
  });
  if (taken) return "There is a tile with this name already";
  await db.product.update({ where: { id: product.id }, data: { name: parsed.data } });
  const training = product.training;
  if (training) after(() => moveFolder(training.id, product.name));
  refresh();
  revalidatePath("/dashboard", "layout");
  return null;
}

/** The color and icon of a tile's book in the library. Only how it looks changes, also for imported tiles. */
export async function saveLook(productId: string, cover: string, icon: string) {
  await requireAdmin();
  await db.product.update({
    where: { id: idSchema.parse(productId) },
    data: lookSchema.parse({ cover, icon }),
  });
  refresh();
}

/** Marks an answer in the preview, as learners' answers are marked, but doesn't keep it. */
export async function answerInPreview(
  trainingId: string,
  stepId: string,
  given: number[],
  wrong = 0,
): Promise<Marked> {
  const { training } = await find(trainingId);
  // Topics, knowledge checks and the final assessment.
  const topic = lessonTopicsOf(training.draft, training.product.name).find((t) =>
    t.steps.some((s) => s.id === stepId && s.type === "question"),
  );
  const step = topic?.steps.find((s) => s.id === stepId);
  if (!topic || !step) throw new Error("Question not found");
  const states = await statesOf(training.draft, training.product.name);
  const quiz = quizSchema.parse(toSection(step, states[step.id], 1).quiz);
  const correct = isRight(quiz, answerSchema.parse(given));
  const left = (topic.tries ?? 0) - Math.max(0, Math.trunc(wrong)) - 1;
  if (!correct && left > 0) return tryAgain(left);
  return {
    correct,
    solution: solutionOf(quiz),
    because: quiz.because,
    audio: quiz.audio ? `/api/media/${quiz.audio}` : null,
    score: null,
  };
}

const signerSchema = z.object({
  signer: z.string().trim().max(80),
  signerTitle: z.string().trim().max(100),
});

/** Who signs the training's certificates. Certificates that were given keep the name they had. */
export async function saveSigner(trainingId: string, signer: string, signerTitle: string) {
  const { training } = await find(trainingId);
  const data = signerSchema.parse({ signer, signerTitle });
  await db.training.update({
    where: { id: training.id },
    data: { signer: data.signer || null, signerTitle: data.signerTitle || null },
  });
}

/** Takes the signature off the training's certificates. */
export async function removeSignature(trainingId: string) {
  const { training } = await find(trainingId);
  await db.training.update({ where: { id: training.id }, data: { signature: null } });
}
