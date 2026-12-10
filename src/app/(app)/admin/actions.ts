"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { AUDIENCE_IDS, type Audience } from "@/lib/audience";
import { COVER_IDS } from "@/lib/covers";
import { db } from "@/lib/db";
import { ICON_LIBRARY } from "@/lib/icon-library";
import { answerSchema, isRight, quizSchema, solutionOf, tryAgain, type Marked } from "@/lib/quiz";
import { requireAdmin } from "@/lib/session";
import { usesClaude, usesHeyGenVoice } from "@/lib/studio/connections";
import {
  PROMPT_MAX,
  closeAutopilot,
  resumeAutopilot,
  startAutopilot,
  stopAutopilot,
  topicInput,
} from "@/lib/studio/autopilot";
import { draftSchema, emptyDraft, lessonTopicsOf, topicsOf, PRESENTERS } from "@/lib/studio/draft";
import { keepInFolder, moveFolder } from "@/lib/studio/folder";
import { queueSteps, startWorker, statesOf, stopWaiting } from "@/lib/studio/jobs";
import { connectHeyGenVideo } from "@/lib/studio/heygen-link";
import { getTraining, lostProgress, publish, toSection, type Problem } from "@/lib/studio/training";
import { StudioError, listAvatarGroups, listAvatarLooks } from "@/lib/studio/heygen";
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
  const made = await makeTile(parsed.data);
  if (typeof made === "string") return made;
  redirect(`/admin/${made.slug}`);
}

/**
 * Adds a tile, and Claude builds its whole training from the master prompt: the sections and topics, every topic, the
 * final assessment, and the animated videos if wanted. The author sees it happen on the training's page.
 */
export async function createWithClaude(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireAdmin();
  if (!usesClaude()) return "Claude isn't connected yet.";
  const parsed = tileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const prompt = z.string().max(PROMPT_MAX, "The prompt is too long").safeParse(form.get("prompt"));
  if (!prompt.success) return prompt.error.issues[0].message;
  if (prompt.data.trim().length < 20) {
    return "Write a little more: what the training is about, and who it is for.";
  }
  const made = await makeTile(parsed.data);
  if (typeof made === "string") return made;
  const problem = await startAutopilot(made.id, prompt.data, form.get("videos") === "on", user.id);
  if (problem) return problem;
  redirect(`/admin/${made.slug}`);
}

async function makeTile({ name, section, icon, cover }: z.infer<typeof tileSchema>) {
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
  if (!training) return "The training couldn't be made";
  after(() => keepInFolder(training.id));
  return { id: training.id, slug: base };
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

/** Puts a video that HeyGen has made already in an instructor step. Returns a message for the author if it can't. */
export async function attachHeyGenVideo(trainingId: string, stepId: string, link: string) {
  const { user, training } = await find(trainingId);
  try {
    const problem = await connectHeyGenVideo(
      training,
      idSchema.parse(stepId),
      z.string().max(500).parse(link),
      user.id,
    );
    if (!problem) after(() => keepInFolder(training.id));
    return problem;
  } catch (error) {
    if (error instanceof StudioError) return error.message;
    console.error("HeyGen video not connected:", error);
    return "That didn't work. Try again.";
  }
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
    const topic = topicsOf(draft).find((t) => t.id === topicId);
    if (!topic) return "This topic isn't there any more.";
    if (!topic.title.trim()) return "Give the topic a name first.";
    const made = topicInput(draft, product.name, topicId, text);
    if (!made) return "This topic isn't there any more.";
    input = made;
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

/** Claude builds the training from the master prompt, or the rest of it: the topics that are still empty. */
export async function buildWithClaude(trainingId: string, prompt: string, videos: boolean) {
  const { user, training } = await find(trainingId);
  if (!usesClaude()) return "Claude isn't connected yet.";
  const text = z.string().max(PROMPT_MAX, "The prompt is too long").safeParse(prompt);
  if (!text.success) return text.error.issues[0].message;
  return startAutopilot(training.id, text.data, z.boolean().parse(videos), user.id);
}

/** Claude goes on with what is missing, after a stop or a problem. */
export async function resumeBuilding(trainingId: string) {
  const { training } = await find(trainingId);
  if (!usesClaude()) return "Claude isn't connected yet.";
  await resumeAutopilot(training.id);
  return null;
}

export async function stopBuilding(trainingId: string) {
  const { training } = await find(trainingId);
  await stopAutopilot(training.id);
}

/** The author has seen how it went. */
export async function closeBuilding(trainingId: string) {
  const { training } = await find(trainingId);
  await closeAutopilot(training.id);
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

/**
 * Who finds a training in their Learning Studio: employees, customers, prospects. Prospects never get its final
 * assessment or a certificate. Progress and certificates of people who no longer see it are kept.
 */
export async function setAudiences(productId: string, audiences: string[]) {
  await requireAdmin();
  const chosen = z
    .array(z.enum(AUDIENCE_IDS as [Audience, ...Audience[]]))
    .max(3)
    .parse(audiences);
  await db.product.update({
    where: { id: idSchema.parse(productId) },
    data: { audiences: [...new Set(chosen)] },
  });
  refresh();
  revalidatePath("/dashboard", "layout");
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

/** The avatars for the editor's avatar picker: the account's own, or HeyGen's, a page at a time. Listing is free. */
export async function avatarGroups(mine: boolean, token?: string) {
  await requireAdmin();
  if (!usesHeyGenVoice()) return { problem: "HeyGen isn't connected." };
  try {
    return await listAvatarGroups(
      z.boolean().parse(mine),
      z.string().max(500).optional().parse(token),
    );
  } catch (error) {
    console.error("HeyGen avatars:", error);
    return {
      problem: error instanceof StudioError ? error.message : "HeyGen can't be reached right now.",
    };
  }
}

export async function avatarLooks(groupId: string) {
  await requireAdmin();
  if (!usesHeyGenVoice()) return { problem: "HeyGen isn't connected." };
  try {
    return {
      looks: await listAvatarLooks(
        z
          .string()
          .regex(/^[A-Za-z0-9_-]{6,80}$/)
          .parse(groupId),
      ),
    };
  } catch (error) {
    console.error("HeyGen looks:", error);
    return {
      problem: error instanceof StudioError ? error.message : "HeyGen can't be reached right now.",
    };
  }
}
