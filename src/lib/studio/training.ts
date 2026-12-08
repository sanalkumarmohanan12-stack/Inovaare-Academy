import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { stepSchema } from "../course-package";
import { db } from "../db";
import { saveCourse, type LessonData } from "../save-course";
import {
  bulletOf,
  checkView,
  coursesOf,
  draftSchema,
  lessonTopicsOf,
  thumbnailOf,
  topicsOf,
  unfinished,
  unfinishedQuestion,
  type Draft,
  type DraftStep,
  type LessonTopic,
} from "./draft";
import { statesOf, type StepState } from "./jobs";

/** What the admin page may do with a tile. */
export type TileKind =
  /** Made by importing course files, like HIPAA. The admin page never changes it. */
  | "protected"
  /** A training made on the admin page. */
  | "studio"
  /** There is nothing in it yet. */
  | "empty";

const withTraining = {
  courses: { select: { id: true, published: true } },
  training: {
    select: { id: true, version: true, publishedVersion: true, courseId: true, updatedAt: true },
  },
} as const;

export async function listTiles() {
  const products = await db.product.findMany({
    orderBy: [{ section: "asc" }, { order: "asc" }],
    include: withTraining,
  });
  return products.map(({ courses, training, ...product }) => {
    const kind: TileKind = training ? "studio" : courses.length > 0 ? "protected" : "empty";
    const live = courses.some((c) => c.published);
    return {
      ...product,
      kind,
      live,
      trainingId: training?.id ?? null,
      changed: live && training !== null && training.version !== training.publishedVersion,
    };
  });
}
export type Tile = Awaited<ReturnType<typeof listTiles>>[number];

/** The training of a tile, or null if it was imported or doesn't exist. */
export async function getTraining(where: Prisma.TrainingWhereUniqueInput) {
  const training = await db.training.findUnique({
    where,
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          section: true,
          icon: true,
          cover: true,
          hidden: true,
          disabled: true,
        },
      },
      course: { select: { published: true } },
    },
  });
  return training && { ...training, draft: draftSchema.parse(training.draft) };
}

export async function getTrainingOf(slug: string) {
  const product = await db.product.findUnique({ where: { slug }, select: { id: true } });
  return product && getTraining({ productId: product.id });
}
export type LoadedTraining = NonNullable<Awaited<ReturnType<typeof getTraining>>>;

/** A step as the player and the database know it. What isn't made yet is shown as words, for the preview. */
export function toSection(step: DraftStep, state: StepState | undefined, order: number) {
  const made = state?.state === "ready" ? state : null;
  const base = {
    order,
    title: step.title.trim(),
    narration: step.script.trim().replace(/\s*\n\s*/g, " "),
    bullets: [] as string[],
    layout: "POINTS" as "POINTS" | "SCENE",
    image: null as string | null,
    imageWidth: null as number | null,
    imageHeight: null as number | null,
    target: [] as number[],
    audio: null as string | null,
    video: null as string | null,
    poster: null as string | null,
    audioMs: made?.ms ?? null,
    quiz: null as object | null,
    note: ("note" in step && step.note?.trim()) || undefined,
  };
  switch (step.type) {
    case "animation": {
      const scene = step.scene ?? made?.scene;
      return {
        ...base,
        kind: "CARD" as const,
        video: made?.file ?? null,
        poster: thumbnailOf(step, made?.file)?.name ?? null,
        layout: made ? ("SCENE" as const) : base.layout,
        bullets: made || !scene || !("points" in scene) ? [] : scene.points.map(bulletOf),
      };
    }
    case "instructor":
      return {
        ...base,
        kind: "CARD" as const,
        // A copied training can have a recording of the instructor's voice instead of a video.
        video: made?.file?.endsWith(".mp4") ? made.file : null,
        poster: made?.file?.endsWith(".mp4") ? (thumbnailOf(step, made.file)?.name ?? null) : null,
        audio: made?.file && !made.file.endsWith(".mp4") ? made.file : null,
        bullets: step.bullets.map((b) => b.trim()).filter(Boolean),
      };
    case "video":
      return {
        ...base,
        kind: "CARD" as const,
        layout: "SCENE" as const,
        video: step.video!.name,
        poster: thumbnailOf(step, step.video?.name)?.name ?? null,
      };
    case "screen":
      return {
        ...base,
        kind: step.click ? ("CLICK" as const) : ("LOOK" as const),
        image: step.image!.name,
        imageWidth: step.image!.width,
        imageHeight: step.image!.height,
        target: step.target ?? [],
        audio: made?.file ?? null,
        bullets: (step.bullets ?? []).map((b) => b.trim()).filter(Boolean),
      };
    case "question": {
      const { quiz } = step;
      return {
        ...base,
        kind: "QUIZ" as const,
        audio: made?.file ?? null,
        quiz: {
          ...(quiz.type === "match"
            ? {
                type: quiz.type,
                pairs: quiz.pairs
                  .filter((p) => p.left.trim() && p.right.trim())
                  .map((p) => ({ left: p.left.trim(), right: p.right.trim() })),
              }
            : quiz.type === "choice"
              ? {
                  type: quiz.type,
                  ...(quiz.multiple !== undefined && { multiple: quiz.multiple }),
                  options: quiz.options
                    .filter((o) => o.text.trim())
                    .map((o) => ({ text: o.text.trim(), ...(o.right && { right: true }) })),
                }
              : {
                  ...quiz,
                  groups: quiz.groups.map((g) => g.trim()),
                  items: quiz.items
                    .filter((i) => i.text.trim())
                    .map((i) => ({ ...i, text: i.text.trim() })),
                }),
          because: step.because.trim(),
          ...(made?.because && { audio: made.because }),
        },
      };
    }
  }
}

/**
 * Something to do before publishing. `topicId` is where the author can do it: a topic, or `check:<section ID>` for a
 * knowledge check, or `assessment`.
 */
export type Problem = { topicId: string | null; stepId: string | null; text: string };

/** What has to be done before learners can see a training. */
export function problemsOf(draft: Draft, states: Record<string, StepState>): Problem[] {
  const problems: Problem[] = [];
  const add = (text: string, topicId: string | null = null, stepId: string | null = null) =>
    problems.push({ topicId, stepId, text });

  if (topicsOf(draft).length === 0) add("Add a section with a topic");
  if (draft.sections.length > 0 && draft.sections.every((s) => s.walkthrough)) {
    add("Add a section before the Product Walkthrough");
  }
  for (const section of draft.sections) {
    const what = section.walkthrough ? "subsection" : "section";
    if (!section.title.trim()) add(`A ${what} has no name`, section.topics[0]?.id);
    if (section.topics.length === 0) add(`The ${what} "${section.title}" has no topics`);
    for (const topic of section.topics) {
      const name = topic.title.trim() || "A topic without a name";
      if (!topic.title.trim()) add("A topic has no name", topic.id);
      if (topic.steps.length === 0) add(`"${name}" is empty`, topic.id);
      if (topic.passMark && !topic.steps.some((s) => s.type === "question")) {
        add(`"${name}" has a pass mark, but no questions`, topic.id);
      }
      let waiting = 0;
      for (const [i, step] of topic.steps.entries()) {
        const missing = unfinished(step);
        const label = `${name}, step ${i + 1}`;
        if (missing) add(`${label}: ${missing}`, topic.id, step.id);
        else if (states[step.id]?.state === "failed")
          add(`${label} couldn't be made`, topic.id, step.id);
        else if (states[step.id]?.state !== "ready") waiting++;
      }
      if (waiting > 0) {
        add(
          `"${name}": ${waiting} ${waiting === 1 ? "step isn't" : "steps aren't"} made yet`,
          topic.id,
        );
      }
    }
    for (const [i, question] of (section.practice ?? []).entries()) {
      const missing = unfinishedQuestion(question);
      const where = `Knowledge check of "${section.title.trim() || "a section"}", question ${i + 1}`;
      if (missing) add(`${where}: ${missing}`, checkView(section.id), question.id);
    }
  }
  for (const [i, question] of (draft.assessment?.questions ?? []).entries()) {
    const missing = unfinishedQuestion(question);
    if (missing) add(`Final assessment, question ${i + 1}: ${missing}`, "assessment", question.id);
  }
  return problems;
}

/** The course's address. It is never one that another course has, because that course would be overwritten. */
async function courseSlug({ courseId, product }: LoadedTraining) {
  if (courseId) {
    return (await db.course.findUniqueOrThrow({ where: { id: courseId }, select: { slug: true } }))
      .slug;
  }
  for (let slug = product.slug; ; slug += "-training") {
    if (!(await db.course.count({ where: { slug } }))) return slug;
  }
}

/** Makes the draft the learners' version. Lessons keep their learners' progress as long as their topic stays. */
export async function publish(training: LoadedTraining, userId: string): Promise<Problem[]> {
  const { draft, product } = training;
  const states = await statesOf(draft, product.name);
  const problems = problemsOf(draft, states);
  if (problems.length > 0) return problems;

  /** The topics of a course, checked by the same rules as imported courses. */
  const lessonsOf = (modules: { topics: LessonTopic[] }[]) =>
    modules.flatMap(({ topics }, m) =>
      topics.map((topic, t): LessonData => {
        const sections = topic.steps.map((step, i) => toSection(step, states[step.id], i + 1));
        for (const {
          order,
          image,
          audio,
          video,
          poster,
          audioMs,
          quiz,
          target,
          ...rest
        } of sections) {
          const checked = stepSchema.safeParse({
            ...rest,
            image: image ?? undefined,
            audio: audio ?? undefined,
            video: video ?? undefined,
            poster: poster ?? undefined,
            audioMs: audioMs ?? undefined,
            quiz: quiz ?? undefined,
            target: target.length ? target : undefined,
          });
          if (!checked.success) {
            const { message } = checked.error.issues[0];
            problems.push({
              topicId: topic.id,
              stepId: topic.steps[order - 1].id,
              text: `${topic.title}, step ${order}: ${message}`,
            });
          }
        }
        return {
          slug: topic.id,
          moduleOrder: m + 1,
          data: {
            title: topic.title.trim(),
            summary: topic.summary.trim() || topic.title.trim(),
            role: topic.role?.trim() || null,
            passMark: topic.passMark,
            tries: topic.tries ?? null,
            order: t + 1,
          },
          sections: sections.map(({ quiz, ...rest }) => ({ ...rest, ...(quiz && { quiz }) })),
        };
      }),
    );
  const courses = coursesOf(draft, product.name).map((course) => ({
    ...course,
    lessons: lessonsOf(course.modules),
  }));
  if (problems.length > 0) return problems;

  const slug = await courseSlug(training);
  const details = (course: (typeof courses)[number], order: number) => ({
    slug: course.id ? `${slug}-${course.id}` : slug,
    product: product.slug,
    instructor: draft.presenter,
    kind: course.kind,
    title: course.title,
    summary: course.summary,
    order,
    published: true,
  });
  const [introduction, ...walkthrough] = courses;
  // Each subsection of the walkthrough is a course of its own, so that learners see it as one.
  for (const [i, course] of walkthrough.entries()) {
    await saveCourse(details(course, i + 1), course.modules, course.lessons);
  }
  await saveCourse(
    details(introduction, 0),
    introduction.modules,
    introduction.lessons,
    async (tx, courseId) => {
      // Subsections that the draft doesn't have any more.
      await tx.course.deleteMany({
        where: {
          productId: product.id,
          slug: { startsWith: `${slug}-`, notIn: walkthrough.map((c) => `${slug}-${c.id}`) },
        },
      });
      await tx.training.update({
        where: { id: training.id },
        data: { courseId, publishedVersion: training.version, publishedAt: new Date() },
      });
      await tx.product.update({ where: { id: product.id }, data: { hidden: false } });
      await tx.trainingRelease.create({
        data: { trainingId: training.id, content: draft, publishedById: userId },
      });
    },
  );
  return [];
}

/** Topics that learners have completed and that the draft doesn't have any more. Publishing deletes those records. */
export async function lostProgress(training: LoadedTraining) {
  if (!training.courseId) return [];
  const gone = await db.lesson.findMany({
    where: {
      // The introduction and the courses of the walkthrough's subsections.
      module: { course: { productId: training.product.id } },
      slug: { notIn: lessonTopicsOf(training.draft, training.product.name).map((t) => t.id) },
      progress: { some: {} },
    },
    select: { title: true, _count: { select: { progress: true } } },
  });
  return gone.map((l) => ({ title: l.title, people: l._count.progress }));
}
