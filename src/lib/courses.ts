import "server-only";
import { db } from "./db";

const byOrder = { order: "asc" } as const;

/** What a course card shows. */
export const courseCard = {
  instructor: { select: { name: true } },
  modules: { select: { _count: { select: { lessons: true } } } },
} as const;

export function listCourses() {
  return db.course.findMany({
    where: { published: true },
    orderBy: [{ product: byOrder }, byOrder],
    include: courseCard,
  });
}

/** Courses the user is enrolled in, with progress and the next lesson to take. */
export async function listEnrolledCourses(userId: string) {
  const enrollments = await db.enrollment.findMany({
    where: { userId, course: { published: true } },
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

/** A published course with its outline and the user's progress. */
export async function getCourse(slug: string, userId: string) {
  const forUser = { where: { userId } };
  const course = await db.course.findFirst({
    where: { slug, published: true },
    include: {
      instructor: { select: { name: true, title: true } },
      product: { select: { slug: true, name: true } },
      enrollments: { ...forUser, select: { userId: true } },
      modules: {
        orderBy: byOrder,
        include: {
          lessons: {
            orderBy: byOrder,
            select: {
              id: true,
              title: true,
              summary: true,
              progress: { ...forUser, select: { lessonId: true } },
            },
          },
        },
      },
    },
  });
  if (!course) return null;

  const { enrollments, modules, ...rest } = course;
  return {
    ...rest,
    enrolled: enrollments.length > 0,
    modules: modules.map((m) => ({
      id: m.id,
      title: m.title,
      lessons: m.lessons.map(({ progress, ...lesson }) => ({
        ...lesson,
        completed: progress.length > 0,
      })),
    })),
  };
}

/**
 * Enrolls the user if needed. Returns the page to open: the given lesson, or the first one they
 * haven't completed. Returns null if the course isn't published.
 */
export async function enterCourse(slug: string, userId: string, lessonId?: string) {
  const course = await getCourse(slug, userId);
  if (!course) return null;
  if (!course.enrolled) {
    const key = { userId, courseId: course.id };
    await db.enrollment.upsert({
      where: { userId_courseId: key },
      create: key,
      update: {},
    });
  }
  const lessons = course.modules.flatMap((m) => m.lessons);
  const lesson = lessons.find((l) => l.id === lessonId) ?? lessons.find((l) => !l.completed);
  return lesson ? `/lessons/${lesson.id}` : `/courses/${course.slug}`;
}

/** Full lesson content. Returns null unless the user is enrolled in its published course. */
export function getLessonForLearner(lessonId: string, userId: string) {
  return db.lesson.findFirst({
    where: {
      id: lessonId,
      module: {
        course: { published: true, enrollments: { some: { userId } } },
      },
    },
    include: {
      sections: { orderBy: byOrder },
      progress: { where: { userId } },
      module: { include: { course: { include: { instructor: true } } } },
    },
  });
}

export type LearnerLesson = NonNullable<
  Awaited<ReturnType<typeof getLessonForLearner>>
>;

/** Titles of the next few lessons the user hasn't completed. NOVI offers them as examples. */
export async function suggestTopics(userId: string) {
  const lessons = await db.lesson.findMany({
    where: { module: { course: { published: true } }, progress: { none: { userId } } },
    orderBy: [{ module: { course: byOrder } }, { module: byOrder }, byOrder],
    select: { title: true },
    take: 3,
  });
  return lessons.map((l) => l.title);
}
