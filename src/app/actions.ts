"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAttempts, recordAnswer } from "@/lib/assessment";
import { enroll, getLessonForLearner, getOutline, lessonsIn } from "@/lib/courses";
import { db } from "@/lib/db";
import { answerSchema, isRight, quizSchema, solutionOf, type Marked } from "@/lib/quiz";
import { requireUser } from "@/lib/session";

async function markComplete(lesson: { id: string; courseId: string }, userId: string) {
  const key = { userId, lessonId: lesson.id };
  await enroll(lesson.courseId, userId);
  await db.lessonProgress.upsert({
    where: { userId_lessonId: key },
    create: key,
    update: {},
  });
  // The list of topics stays on screen, so it has to learn about the progress.
  revalidatePath("/products/[slug]", "layout");
}

/** Marks a lesson complete, then opens the product's next one (or its page after the last). */
export async function completeLesson(lessonId: string) {
  const user = await requireUser();
  const lesson = await getLessonForLearner(lessonId, user.id);
  if (!lesson) throw new Error("Lesson not found");
  const { course } = lesson.module;

  if (lesson.passMark && lesson.progress.length === 0) {
    const { passed } = await getAttempts(lessonId, user.id);
    if (!passed) throw new Error("This assessment hasn't been passed");
  }
  await markComplete({ id: lessonId, courseId: course.id }, user.id);

  const product = `/products/${course.product.slug}`;
  const outline = await getOutline(course.product.slug, user.id);
  const lessons = lessonsIn(outline?.courses ?? []);
  const next = lessons[lessons.findIndex((l) => l.id === lessonId) + 1];
  redirect(next ? `${product}/${next.id}` : product);
}

/** Marks the answer to a question. In an assessment, it counts. */
export async function answerQuestion(
  lessonId: string,
  sectionId: string,
  given: number[],
): Promise<Marked> {
  const user = await requireUser();
  const answer = answerSchema.parse(given);
  const lesson = await getLessonForLearner(lessonId, user.id);
  const section = lesson?.sections.find((s) => s.id === sectionId && s.kind === "QUIZ");
  if (!lesson || !section) throw new Error("Question not found");

  const quiz = quizSchema.parse(section.quiz);
  const correct = isRight(quiz, answer);
  const score = lesson.passMark
    ? await recordAnswer(
        {
          id: lesson.id,
          passMark: lesson.passMark,
          questions: lesson.sections.filter((s) => s.kind === "QUIZ").map((s) => s.order),
        },
        user.id,
        section.order,
        correct,
      )
    : null;
  if (score?.passed) {
    await markComplete({ id: lesson.id, courseId: lesson.module.course.id }, user.id);
  }
  return {
    correct,
    solution: solutionOf(quiz),
    because: quiz.because,
    audio: quiz.audio ? `/api/media/${quiz.audio}` : null,
    score,
  };
}
