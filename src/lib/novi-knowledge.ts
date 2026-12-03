import "server-only";
import { PRODUCT_NAME } from "./brand";
import { db } from "./db";
import type { NoviLink } from "./novi-protocol";
import { listProducts } from "./products";
import { searchLearning } from "./search";

/** Something NOVI can answer from, and where to send people who want more. */
export type Source = {
  kind: "guide" | "course" | "lesson";
  id: string;
  title: string;
  text: string;
  link: NoviLink | null;
  course?: { slug: string; title: string };
};

/** Above this many characters, NOVI reads only the content that matches the question. */
const READ_EVERYTHING = 300_000;

const byOrder = { order: "asc" } as const;

async function productGuide(): Promise<Source> {
  const products = await listProducts();
  return {
    kind: "guide",
    id: "products",
    title: "Inovaare products and their courses",
    link: null,
    text: products
      .map((p) => `${p.name}: ${p.courses.map((c) => c.title).join("; ") || "no courses yet"}.`)
      .join("\n"),
  };
}

const APP_GUIDE: Source = {
  kind: "guide",
  id: "app",
  title: `How to use ${PRODUCT_NAME}`,
  link: null,
  text: `${PRODUCT_NAME} is Inovaare's training app. Each course is taught by an AI instructor.
The first page after signing in shows the Inovaare products. To take a course, choose a product, choose one of its courses, and select Enroll and start.
A lesson can be taken live: the instructor speaks each section on video, and learners can interrupt with spoken or typed questions. Every lesson can also be read as text.
Finishing a lesson opens the next one. My learning shows the courses a person has joined and how many lessons they have completed.
NOVI is the guide on the products page. NOVI answers questions about the courses and the app, finds lessons, and opens a course when asked.`,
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

  const guides = [APP_GUIDE, await productGuide()];
  const sources = courses.flatMap((course): Source[] => {
    const enrolled = course.enrollments.length > 0;
    const lessons = course.modules.flatMap((m) => m.lessons);
    return [
      {
        kind: "course",
        id: course.id,
        course,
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
        kind: "lesson" as const,
        id: lesson.id,
        course,
        title: `Lesson: ${lesson.title} (in ${course.title})`,
        text: [lesson.summary, ...lesson.sections.map((s) => `${s.title}\n${s.narration}`)].join(
          "\n\n",
        ),
        link: lessonLink(lesson, course, enrolled),
      })),
    ];
  });

  const size = sources.reduce((n, s) => n + s.text.length, 0);
  if (size <= READ_EVERYTHING) return [...guides, ...sources];
  const matches = (await searchLearning(question, userId, 12)) ?? [];
  return [...guides, ...sources.filter((s) => matches.some((m) => m.id === s.id))];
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
