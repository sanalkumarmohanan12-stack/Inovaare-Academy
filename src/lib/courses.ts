import "server-only";
import { cache } from "react";
import { coursesFor, getAudience, productsFor } from "./audience";
import { db } from "./db";

/** Courses that the viewer can see: published, of a training that isn't disabled and is ticked for their audience. */
export const visibleCourses = async () => coursesFor(await getAudience());

const byOrder = { order: "asc" } as const;

/** What a course card shows. */
export const courseCard = {
  instructor: { select: { name: true } },
  modules: { select: { _count: { select: { lessons: true } } } },
} as const;

export async function listCourses(productId?: string) {
  return db.course.findMany({
    where: { ...(await visibleCourses()), productId },
    orderBy: [{ product: { section: "asc" } }, { product: byOrder }, byOrder],
    include: courseCard,
  });
}

/** Courses the user is enrolled in, with progress and the next lesson to take. */
export async function listEnrolledCourses(userId: string) {
  const enrollments = await db.enrollment.findMany({
    where: { userId, course: await visibleCourses() },
    orderBy: { createdAt: "desc" },
    include: {
      course: {
        include: {
          modules: {
            orderBy: byOrder,
            include: {
              lessons: {
                orderBy: byOrder,
                select: {
                  id: true,
                  title: true,
                  progress: { where: { userId }, select: { lessonId: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return enrollments.map(({ course }) => {
    const lessons = course.modules.flatMap((m) => m.lessons);
    return {
      slug: course.slug,
      title: course.title,
      total: lessons.length,
      completed: lessons.filter((l) => l.progress.length > 0).length,
      next: lessons.find((l) => l.progress.length === 0) ?? null,
    };
  });
}

/** Time to answer a question, and to hear the explanation. */
const ANSWER_MS = 22_000;

/** How long a step takes to watch: its recording, or the time to read it aloud, and a short rest. */
export const stepMs = (step: { kind: string; audioMs: number | null; narration: string }) =>
  (step.audioMs ?? step.narration.split(/\s+/).length * 400) +
  (step.kind === "QUIZ" ? ANSWER_MS : 1000);

/** Everything there is to learn about a product, in teaching order, with the user's progress. */
export const getOutline = cache(async (productSlug: string, userId: string) => {
  const audience = await getAudience();
  const product = await db.product.findUnique({
    where: { slug: productSlug, ...productsFor(audience) },
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
      courses: {
        where: {
          published: true,
          ...(audience === "PROSPECT" ? { kind: { not: "ASSESSMENT" as const } } : {}),
        },
        orderBy: [{ kind: "asc" }, byOrder],
        select: {
          id: true,
          slug: true,
          kind: true,
          title: true,
          modules: {
            orderBy: byOrder,
            select: {
              id: true,
              title: true,
              part: true,
              lessons: {
                // Prospects don't take tests, also not a scored topic inside a course.
                where: audience === "PROSPECT" ? { passMark: null } : {},
                orderBy: byOrder,
                select: {
                  id: true,
                  title: true,
                  role: true,
                  sections: { select: { kind: true, audioMs: true, narration: true } },
                  progress: { where: { userId }, select: { lessonId: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!product) return null;
  return {
    ...product,
    courses: product.courses.map((course) => ({
      ...course,
      modules: course.modules.map((module) => ({
        ...module,
        lessons: module.lessons.map(({ progress, sections, ...lesson }) => ({
          ...lesson,
          minutes: Math.max(1, Math.round(sections.reduce((n, s) => n + stepMs(s), 0) / 60_000)),
          completed: progress.length > 0,
        })),
      })),
    })),
  };
});

export type Outline = NonNullable<Awaited<ReturnType<typeof getOutline>>>;

export const lessonsIn = (courses: Outline["courses"]) =>
  courses.flatMap((c) => c.modules).flatMap((m) => m.lessons);

/** The page of a course's next lesson, or its first one if all are complete. */
export async function findCoursePage(slug: string, userId: string, lessonId?: string) {
  const course = await db.course.findFirst({
    where: { slug, ...(await visibleCourses()) },
    select: { id: true, product: { select: { slug: true } } },
  });
  const outline = course && (await getOutline(course.product.slug, userId));
  if (!outline) return null;
  const lessons = lessonsIn(outline.courses.filter((c) => c.id === course.id));
  const lesson =
    lessons.find((l) => l.id === lessonId) ?? lessons.find((l) => !l.completed) ?? lessons[0];
  return lesson ? `/products/${outline.slug}/${lesson.id}` : `/products/${outline.slug}`;
}

/** Adds the course to the user's learning. */
export async function enroll(courseId: string, userId: string) {
  const key = { userId, courseId };
  await db.enrollment.upsert({ where: { userId_courseId: key }, create: key, update: {} });
}

/** Full lesson content. Returns null unless its course is published and meant for the viewer. */
export async function getLessonForLearner(lessonId: string, userId: string) {
  const prospect = (await getAudience()) === "PROSPECT";
  return db.lesson.findFirst({
    where: {
      id: lessonId,
      module: { course: await visibleCourses() },
      ...(prospect ? { passMark: null } : {}),
    },
    include: {
      sections: { orderBy: byOrder },
      progress: { where: { userId } },
      module: {
        include: {
          course: { include: { instructor: true, product: { select: { id: true, slug: true } } } },
        },
      },
    },
  });
}

export type LearnerLesson = NonNullable<Awaited<ReturnType<typeof getLessonForLearner>>>;

/** Titles of a few lessons the user hasn't completed. NOVI offers them as examples. */
export async function suggestTopics(userId: string, productId?: string) {
  const lessons = await db.lesson.findMany({
    where: {
      module: { course: { ...(await visibleCourses()), productId } },
      progress: { none: { userId } },
      title: { not: { startsWith: "Meet " } }, // It introduces the instructor, so it isn't a topic to ask about.
    },
    orderBy: [{ module: { course: byOrder } }, { module: byOrder }, byOrder],
    select: { title: true },
    take: 3,
  });
  return lessons.map((l) => l.title);
}

/** Everything a step says, for NOVI and the live instructor to answer from. */
export const stepText = (step: {
  title: string;
  narration: string;
  bullets: string[];
  note: string | null;
}) =>
  [step.title, step.narration, ...step.bullets.map((b) => `- ${b}`), step.note]
    .filter(Boolean)
    .join("\n");
