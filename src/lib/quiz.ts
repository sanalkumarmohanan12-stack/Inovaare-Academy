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
    /** Learners can choose several answers. Without it, they can when more than one is right. */
    multiple: z.boolean().optional(),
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
    type: z.literal("match"),
    /** Each thing on the left, and what belongs to it. Learners get the right sides shuffled. */
    pairs: z
      .array(z.object({ left: text(120), right: text(120) }))
      .min(2)
      .max(6)
      .refine(
        (pairs) => new Set(pairs.map((p) => p.right)).size === pairs.length,
        "Each right side has to be different",
      ),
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
  /** The right sides are in the shuffled order of `cardOrder`. */
  | { type: "match"; lefts: string[]; rights: string[] }
  /** Every click gets an answer at once, so the browser has to know the places. */
  | { type: "spot"; spots: Extract<Quiz, { type: "spot" }>["spots"] };

export function viewOf(quiz: Quiz): QuizView {
  switch (quiz.type) {
    case "choice":
      return {
        type: "choice",
        options: quiz.options.map((o) => o.text),
        multiple: quiz.multiple ?? quiz.options.filter((o) => o.right).length > 1,
      };
    case "sort":
      return { type: "sort", groups: quiz.groups, items: quiz.items.map((i) => i.text) };
    case "match": {
      const order = cardOrder(quiz.pairs.map((p) => p.right));
      return {
        type: "match",
        lefts: quiz.pairs.map((p) => p.left),
        rights: order.map((i) => quiz.pairs[i].right),
      };
    }
    case "spot":
      return { type: "spot", spots: quiz.spots };
  }
}

/**
 * The order in which learners get the cards of a matching question: shuffled, never as they are written, and always
 * the same for the same cards, so that the server knows it when it marks the answer.
 */
export function cardOrder(cards: string[]) {
  let seed = 2166136261;
  for (const letter of cards.join("|")) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  const random = () => {
    seed =
      Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
  const order = cards.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // A shuffle can leave everything in place. Then each card moves one place on.
  if (order.every((card, i) => card === i)) order.push(order.shift()!);
  return order;
}

/**
 * Choice: the numbers of the chosen options. Sort: the group of every item. Match: for each thing on the left, the
 * number of the card put on it, as the cards were shown. Spot: the numbers of the places that were found without help.
 */
export const answerSchema = z.array(z.number().int().min(0).max(7)).max(8);

/** The right answer, in the same form. */
export function solutionOf(quiz: Quiz): number[] {
  switch (quiz.type) {
    case "choice":
      return quiz.options.flatMap((o, i) => (o.right ? i : []));
    case "sort":
      return quiz.items.map((i) => i.group);
    case "match": {
      const order = cardOrder(quiz.pairs.map((p) => p.right));
      return quiz.pairs.map((_, i) => order.indexOf(i));
    }
    case "spot":
      return quiz.spots.map((_, i) => i);
  }
}

export function isRight(quiz: Quiz, answer: number[]) {
  const solution = solutionOf(quiz);
  if (quiz.type === "sort" || quiz.type === "match") {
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
  /**
   * In a knowledge check, after a wrong answer: how many more times the learner can answer. The right answer isn't
   * given until this is 0.
   */
  left?: number;
  /** The certificate that passing the final assessment of a training earned. */
  certificate?: string;
};

/** The answer to a wrong try in a knowledge check, which doesn't give the right answer away. */
export const tryAgain = (left: number): Marked => ({
  correct: false,
  solution: [],
  because: "",
  audio: null,
  score: null,
  left,
});
