import { z } from "zod";

// Questions in a lesson. The server keeps the answers, and tells the browser only after the learner has answered.

const text = (max: number) => z.string().trim().min(1).max(max);
const part = z.number().min(0).max(1);

const shared = {
  /** Shown and said after the answer. */
  because: text(600),
  /** Recording of `because`. In a package, a path next to course.json. */
  audio: z.string().optional(),
};

export const quizSchema = z.discriminatedUnion("type", [
  z.object({
    ...shared,
    type: z.literal("choice"),
    options: z
      .array(z.object({ text: text(160), right: z.boolean().optional() }))
      .min(2)
      .max(6)
      .refine((options) => options.some((o) => o.right), "One option has to be right"),
  }),
  z.object({
    ...shared,
    type: z.literal("sort"),
    groups: z.tuple([text(40), text(40)]),
    items: z
      .array(z.object({ text: text(120), group: z.union([z.literal(0), z.literal(1)]) }))
      .min(2)
      .max(8),
  }),
  z.object({
    ...shared,
    type: z.literal("spot"),
    spots: z
      .array(
        z.object({
          name: text(60),
          because: text(120),
          /** Left, top, right, bottom, each from 0 to 1 of the picture. */
          area: z.tuple([part, part, part, part]),
        }),
      )
      .min(1)
      .max(8),
  }),
]);

export type Quiz = z.infer<typeof quizSchema>;

/** What the browser gets before the learner has answered. */
export type QuizView =
  | { type: "choice"; options: string[]; multiple: boolean }
  | { type: "sort"; groups: [string, string]; items: string[] }
  /** Every click gets an answer at once, so the browser has to know the places. */
  | { type: "spot"; spots: Extract<Quiz, { type: "spot" }>["spots"] };

export function viewOf(quiz: Quiz): QuizView {
  switch (quiz.type) {
    case "choice":
      return {
        type: "choice",
        options: quiz.options.map((o) => o.text),
        multiple: quiz.options.filter((o) => o.right).length > 1,
      };
    case "sort":
      return { type: "sort", groups: quiz.groups, items: quiz.items.map((i) => i.text) };
    case "spot":
      return { type: "spot", spots: quiz.spots };
  }
}

/**
 * Choice: the numbers of the chosen options. Sort: the group of every item. Spot: the numbers of the places that were
 * found without help.
 */
export const answerSchema = z.array(z.number().int().min(0).max(7)).max(8);

/** The right answer, in the same form. */
export function solutionOf(quiz: Quiz): number[] {
  switch (quiz.type) {
    case "choice":
      return quiz.options.flatMap((o, i) => (o.right ? i : []));
    case "sort":
      return quiz.items.map((i) => i.group);
    case "spot":
      return quiz.spots.map((_, i) => i);
  }
}

export function isRight(quiz: Quiz, answer: number[]) {
  const solution = solutionOf(quiz);
  if (quiz.type === "sort") {
    return answer.length === solution.length && answer.every((group, i) => group === solution[i]);
  }
  const given = new Set(answer);
  return given.size === solution.length && solution.every((i) => given.has(i));
}

export type Score = { correct: number; total: number; passed: boolean };

/** What the browser gets after the learner has answered. */
export type Marked = {
  correct: boolean;
  solution: number[];
  because: string;
  audio: string | null;
  /** The result of an assessment, after its last question. */
  score: Score | null;
};
