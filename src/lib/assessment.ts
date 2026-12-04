import "server-only";
import { db } from "./db";
import type { Score } from "./quiz";

type Answers = Record<string, boolean>;

/** The questions that were answered in a try that isn't finished, and the last time this person passed. */
export async function getAttempts(lessonId: string, userId: string) {
  const [open, passed] = await Promise.all([
    db.quizAttempt.findFirst({ where: { userId, lessonId, finishedAt: null } }),
    db.quizAttempt.findFirst({
      where: { userId, lessonId, passed: true },
      orderBy: { finishedAt: "desc" },
    }),
  ]);
  return { answers: (open?.answers ?? {}) as Answers, passed };
}

/**
 * Writes down whether an answer is correct. Only the first answer to a question counts, until a new try starts.
 * Returns the score when every question has been answered.
 */
export async function recordAnswer(
  lesson: { id: string; passMark: number; questions: number[] },
  userId: string,
  question: number,
  correct: boolean,
): Promise<Score | null> {
  return db.$transaction(async (tx) => {
    // Two answers at the same moment have to wait for each other.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${userId} ${lesson.id}`}))`;
    const attempt =
      (await tx.quizAttempt.findFirst({
        where: { userId, lessonId: lesson.id, finishedAt: null },
      })) ?? (await tx.quizAttempt.create({ data: { userId, lessonId: lesson.id } }));
    const answers: Answers = { [question]: correct, ...(attempt.answers as Answers) };
    const finished = lesson.questions.every((q) => q in answers);
    const total = lesson.questions.length;
    const right = lesson.questions.filter((q) => answers[q]).length;
    const passed = finished && right * 100 >= lesson.passMark * total;
    await tx.quizAttempt.update({
      where: { id: attempt.id },
      data: {
        answers,
        ...(finished && { correct: right, total, passed, finishedAt: new Date() }),
      },
    });
    return finished ? { correct: right, total, passed } : null;
  });
}
