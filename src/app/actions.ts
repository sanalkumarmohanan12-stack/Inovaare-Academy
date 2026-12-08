"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAttempts, recordAnswer } from "@/lib/assessment";
import { enroll, getLessonForLearner, getOutline, lessonsIn } from "@/lib/courses";
import { db } from "@/lib/db";
import { issueCertificate } from "@/lib/certificates";
import { answerSchema, isRight, quizSchema, solutionOf, tryAgain, type Marked } from "@/lib/quiz";
import { isProspect } from "@/lib/audience";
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

/**
 * Marks the answer to a question. In an assessment, it counts, and passing the final assessment of a training earns a
 * certificate. In a knowledge check, `wrong` is how many wrong answers the learner gave to it before.
 */
export async function answerQuestion(
  lessonId: string,
  sectionId: string,
  given: number[],
  wrong = 0,
): Promise<Marked> {
  const user = await requireUser();
  const answer = answerSchema.parse(given);
  const lesson = await getLessonForLearner(lessonId, user.id);
  const section = lesson?.sections.find((s) => s.id === sectionId && s.kind === "QUIZ");
  if (!lesson || !section) throw new Error("Question not found");

  const quiz = quizSchema.parse(section.quiz);
  const correct = isRight(quiz, answer);
  // Nothing is recorded: the learner is only practicing.
  const left = (lesson.tries ?? 0) - Math.max(0, Math.trunc(wrong)) - 1;
  if (!correct && !lesson.passMark && left > 0) return tryAgain(left);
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
  let certificate: string | undefined;
  if (score?.passed) {
    const { course } = lesson.module;
    await markComplete({ id: lesson.id, courseId: course.id }, user.id);
    // Prospects never reach an assessment, and never get a certificate.
    if (course.kind === "ASSESSMENT" && !isProspect(user)) {
      certificate = (await issueCertificate(user, course.product.id, score)).id;
    }
  }
  return {
    correct,
    solution: solutionOf(quiz),
    because: quiz.because,
    audio: quiz.audio ? `/api/media/${quiz.audio}` : null,
    score,
    certificate,
  };
}
