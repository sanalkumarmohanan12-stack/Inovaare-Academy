import { z } from "zod";
import { targetSchema } from "../course-package";
import { missingIn, simpleSceneSchema, type Point } from "./scene";

// A training as its author works on it. Unlike a published one, it can be unfinished: steps can be empty, and what is
// missing is only checked before it is published. The browser and the server share this file.

const id = z.string().regex(/^[a-z][a-z0-9]{5,20}$/);
const stored = (type: string) => z.string().regex(new RegExp(`^[0-9a-f]{32}\\.${type}$`));
const text = (max: number) => z.string().max(max);

export const SCRIPT_MAX = 1000;

const common = { id, title: text(80), script: text(SCRIPT_MAX) };

/** Counts how often the author wanted a different one, although nothing else changed. */
const take = z.number().int().min(0).max(99).default(0);

export const draftStepSchema = z.discriminatedUnion("type", [
  z.object({
    ...common,
    type: z.literal("animation"),
    /** What the author wants to see, in their own words. */
    wish: text(600),
    /** Empty until the author or Claude has designed it. */
    scene: simpleSceneSchema.nullable(),
    take,
  }),
  z.object({
    ...common,
    type: z.literal("instructor"),
    /** Words beside the instructor. */
    bullets: z.array(text(160)).max(6),
    take,
  }),
  z.object({
    ...common,
    type: z.literal("screen"),
    image: z
      .object({ name: stored("webp"), width: z.number().int(), height: z.number().int() })
      .nullable(),
    target: targetSchema.nullable(),
    /** The learner has to click the target in "Try it". */
    click: z.boolean(),
  }),
  z.object({
    ...common,
    type: z.literal("video"),
    video: z.object({ name: stored("mp4"), ms: z.number().int().positive() }).nullable(),
  }),
  z.object({
    ...common,
    type: z.literal("question"),
    because: text(600),
    quiz: z.discriminatedUnion("type", [
      z.object({
        type: z.literal("choice"),
        options: z.array(z.object({ text: text(160), right: z.boolean() })).max(6),
      }),
      z.object({
        type: z.literal("sort"),
        groups: z.tuple([text(40), text(40)]),
        items: z
          .array(z.object({ text: text(120), group: z.union([z.literal(0), z.literal(1)]) }))
          .max(8),
      }),
    ]),
  }),
]);
export type DraftStep = z.infer<typeof draftStepSchema>;
export type StepType = DraftStep["type"];

const topicSchema = z.object({
  id,
  title: text(80),
  summary: text(200),
  /** What the topic should teach. Claude writes from it. */
  brief: text(8000),
  /** Facts that Claude wrote without having them from the author. */
  check: z.array(text(400)).max(20).default([]),
  passMark: z.number().int().min(1).max(100).nullable(),
  steps: z.array(draftStepSchema).max(40),
});
export type DraftTopic = z.infer<typeof topicSchema>;

export const draftSchema = z.object({
  summary: text(300),
  /** Who presents, and so the voice. */
  presenter: z.enum(["ava", "sanal"]),
  sections: z
    .array(z.object({ id, title: text(80), topics: z.array(topicSchema).max(40) }))
    .max(30),
});
export type Draft = z.infer<typeof draftSchema>;
export type Presenter = Draft["presenter"];

export const PRESENTERS: Record<Presenter, { name: string; text: string; host: "ava" | "raj" }> = {
  ava: { name: "Ava", text: "A friendly voice, free to use", host: "ava" },
  // The cartoon next to Sanal's voice. Ava's face wouldn't fit it.
  sanal: { name: "Sanal", text: "Sanal's own voice, from HeyGen", host: "raj" },
};

/** Letters and numbers only, and a letter first. They are also the addresses (slugs) of lessons. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `t${Array.from(bytes, (b) => (b % 36).toString(36)).join("")}`;
}

export const emptyDraft = (presenter: Presenter): Draft => ({
  summary: "",
  presenter,
  sections: [],
});

export const newTopic = (title: string): DraftTopic => ({
  id: newId(),
  title,
  summary: "",
  brief: "",
  check: [],
  passMark: null,
  steps: [],
});

export function newStep(type: StepType): DraftStep {
  const base = { id: newId(), title: "", script: "" };
  switch (type) {
    case "animation":
      return { ...base, type, wish: "", scene: null, take: 0 };
    case "instructor":
      return { ...base, type, bullets: [], take: 0 };
    case "screen":
      return { ...base, type, image: null, target: null, click: true };
    case "video":
      return { ...base, type, video: null };
    case "question":
      return {
        ...base,
        type,
        because: "",
        quiz: {
          type: "choice",
          options: [
            { text: "", right: true },
            { text: "", right: false },
            { text: "", right: false },
          ],
        },
      };
  }
}

export const topicsOf = (draft: Draft) => draft.sections.flatMap((s) => s.topics);
export const stepsOf = (draft: Draft) => topicsOf(draft).flatMap((t) => t.steps);

/** About how long it takes to say something, in seconds. */
export const secondsOf = (script: string) =>
  Math.round((script.trim().split(/\s+/).filter(Boolean).length / 150) * 60);

export const bulletOf = ({ title, text }: Point) => (text ? `${title}: ${text}` : title);

/** What has to be filled in before a step can be made, or null. */
export function unfinished(step: DraftStep): string | null {
  if (!step.title.trim()) return "Give this step a title";
  if (!step.script.trim()) {
    if (step.type === "question") return "Write the question";
    return step.type === "video" ? "Write what happens in the video" : "Write what is said";
  }
  switch (step.type) {
    case "screen":
      if (!step.image) return "Add a screenshot";
      return step.click && !step.target ? "Mark the place to click on the screenshot" : null;
    case "video":
      return step.video ? null : "Add the video";
    case "question": {
      if (!step.because.trim()) return "Explain the right answer";
      const { quiz } = step;
      if (quiz.type === "choice") {
        const filled = quiz.options.filter((o) => o.text.trim());
        if (filled.length < 2) return "Write at least two answers";
        return filled.some((o) => o.right) ? null : "Mark the right answer";
      }
      if (quiz.groups.some((g) => !g.trim())) return "Name both groups";
      return quiz.items.filter((i) => i.text.trim()).length < 2 ? "Write at least two cards" : null;
    }
    case "animation":
      return step.scene && missingIn(step.scene);
    default:
      return null;
  }
}
