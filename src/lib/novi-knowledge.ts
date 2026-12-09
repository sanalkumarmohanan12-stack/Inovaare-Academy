import "server-only";
import { PRODUCT_NAME } from "./brand";
import { stepText, visibleCourses } from "./courses";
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

async function productGuide(only?: string): Promise<Source> {
  const products = (await listProducts()).filter((p) => !only || p.id === only);
  return {
    kind: "guide",
    id: "products",
    title: "The library: compliance trainings, Inovaare products and their courses",
    link: null,
    text: products
      .map(
        (p) =>
          `${p.name} (${p.section === "COMPLIANCE" ? "compliance training" : "product"}): ${p.courses.map((c) => c.title).join("; ") || "no courses yet"}.`,
      )
      .join("\n"),
  };
}

const APP_GUIDE: Source = {
  kind: "guide",
  id: "app",
  title: `How to use ${PRODUCT_NAME}`,
  link: null,
  text: `${PRODUCT_NAME} is Inovaare's training app. Each course is taught by an instructor.
The first page after signing in is the Library. It has two sections: Compliance, with the trainings that employees need, such as HIPAA, and Product, with the Inovaare products. Choosing one opens its training: the topics are on the left, and the chosen topic plays on the right. Topics start with the instructor and the background people need, and then walk through each part of the product. People can follow the order or choose any topic.
A lesson is a series of steps. In Watch, the instructor explains each step and points at the right place on a picture of the real screen. In Try it, the learner makes each click themselves and can ask for hints. Some trainings, such as HIPAA, have questions between the videos, and end with an assessment that people have to pass. They can try again as often as they like. The twins do not give the answers. The words of every step are also shown as text. People can pause, change the speed, turn the sound off, or go to any step.
If the live instructor is turned on, a lesson can also be taken live on video, with spoken or typed questions.
Finishing a lesson opens the next one. My Learning Dashboard shows the courses a person has started and how many lessons they have completed.
Ally and Apex are the twins in the corner of the library and of each training: the two peaks of the Inovaare logo. Ally helps people get it right and Apex helps them prove it. People call them by saying "Hey Ally" or "Hey Apex", or by tapping them. Ally answers questions about the courses and the app, finds lessons, and opens a course when asked; Apex keeps an eye on progress and certificates. In a training, the twins only help with its subject.`,
};

/** Every published course and lesson, of one product if given, in a fixed order so that Claude's prompt cache can be reused. */
export async function loadKnowledge(question: string, productId?: string): Promise<Source[]> {
  const courses = await db.course.findMany({
    where: { ...(await visibleCourses()), productId },
    orderBy: [byOrder, { id: "asc" }],
    include: {
      instructor: { select: { name: true } },
      modules: {
        orderBy: byOrder,
        include: {
          // Without the questions, because NOVI shouldn't help with them.
          lessons: {
            orderBy: byOrder,
            include: { sections: { where: { kind: { not: "QUIZ" } }, orderBy: byOrder } },
          },
        },
      },
    },
  });

  const guides = [APP_GUIDE, await productGuide(productId)];
  const sources = courses.flatMap((course): Source[] => {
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
        text: [lesson.summary, ...lesson.sections.map(stepText)].join("\n\n"),
        link: lessonLink(lesson, course),
      })),
    ];
  });

  const size = sources.reduce((n, s) => n + s.text.length, 0);
  if (size <= READ_EVERYTHING) return [...guides, ...sources];
  const matches = (await searchLearning(question, 12, productId)) ?? [];
  return [...guides, ...sources.filter((s) => matches.some((m) => m.id === s.id))];
}

export function lessonLink(
  lesson: { id: string; title: string },
  course: { title: string },
): NoviLink {
  return {
    href: `/lessons/${lesson.id}`,
    title: lesson.title,
    detail: `Lesson in ${course.title}`,
  };
}
