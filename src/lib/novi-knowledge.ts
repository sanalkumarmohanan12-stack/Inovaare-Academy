import "server-only";
import { PRODUCT_NAME } from "./brand";
import { db } from "./db";
import type { NoviLink } from "./novi-protocol";
import { searchLearning } from "./search";

/** Something NOVI can answer from, and where to send people who want more. */
export type Source = { id: string; title: string; text: string; link: NoviLink | null };

/** Above this many characters, NOVI reads only the content that matches the question. */
const READ_EVERYTHING = 300_000;

const byOrder = { order: "asc" } as const;

const APP_GUIDE: Source = {
  id: "app",
  title: `How to use ${PRODUCT_NAME}`,
  link: null,
  text: `${PRODUCT_NAME} is Inovaare's training app. Each course is taught by an AI instructor.
To take a course, open Courses, choose one, and select Enroll and start.
A lesson can be taken live: the instructor speaks each section on video, and learners can interrupt with spoken or typed questions. Every lesson can also be read as text.
Finishing a lesson opens the next one. My learning shows the courses a person has joined and how many lessons they have completed.
NOVI is the guide on the welcome page. NOVI answers questions about the courses and the app, and finds lessons.`,
};

/** Every published course and lesson, in a fixed order so that Claude's prompt cache can be reused. */
export async function loadKnowledge(question: string, userId: string): Promise<Source[]> {
  const courses = await db.course.findMany({
    where: { published: true },
    orderBy: [byOrder, { id: "asc" }],
    include: {
      instructor: { select: { name: true } },
      enrollments: { where: { userId }, select: { userId: true } },
      modules: {
        orderBy: byOrder,
        include: {
          lessons: { orderBy: byOrder, include: { sections: { orderBy: byOrder } } },
        },
      },
    },
  });

  const sources = courses.flatMap((course): Source[] => {
    const enrolled = course.enrollments.length > 0;
    const lessons = course.modules.flatMap((m) => m.lessons);
    return [
      {
        id: course.id,
        title: `Course: ${course.title}`,
        text: [
          course.summary,
          `Instructor: ${course.instructor.name} (AI).`,
          ...course.modules.map(
            (m) => `Module "${m.title}". Lessons: ${m.lessons.map((l) => l.title).join("; ")}.`,
          ),
        ].join("\n"),
        link: { href: `/courses/${course.slug}`, title: course.title, detail: "Course" },
      },
      ...lessons.map((lesson) => ({
        id: lesson.id,
        title: `Lesson: ${lesson.title} (in ${course.title})`,
        text: [lesson.summary, ...lesson.sections.map((s) => `${s.title}\n${s.narration}`)].join(
          "\n\n",
        ),
        link: lessonLink(lesson, course, enrolled),
      })),
    ];
  });

  const size = sources.reduce((n, s) => n + s.text.length, 0);
  if (size <= READ_EVERYTHING) return [APP_GUIDE, ...sources];
  const matches = (await searchLearning(question, userId, 12)) ?? [];
  return [APP_GUIDE, ...sources.filter((s) => matches.some((m) => m.id === s.id))];
}

/** Lessons only open for people enrolled in the course, so others go to the course page. */
export function lessonLink(
  lesson: { id: string; title: string },
  course: { slug: string; title: string },
  enrolled: boolean,
): NoviLink {
  return enrolled
    ? { href: `/lessons/${lesson.id}`, title: lesson.title, detail: `Lesson in ${course.title}` }
    : {
        href: `/courses/${course.slug}`,
        title: lesson.title,
        detail: `Lesson. Enroll in ${course.title} to open it.`,
      };
}
