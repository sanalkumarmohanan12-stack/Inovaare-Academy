import { z } from "zod";
import { targetSchema } from "../course-package";
import { fitsRich } from "../rich-text";
import { missingIn, simpleSceneSchema, type Point } from "./scene";

// A training as its author works on it. Unlike a published one, it can be unfinished: steps can be empty, and what is
// missing is only checked before it is published. The browser and the server share this file.

const id = z.string().regex(/^[a-z][a-z0-9]{5,20}$/);
const stored = (type: string) => z.string().regex(new RegExp(`^[0-9a-f]{32}\\.${type}$`));
const text = (max: number) => z.string().max(max);
/** Text that may be formatted (see rich-text.ts). Its words count, not the formatting. */
const rich = (max: number) => z.string().refine(fitsRich(max), `Use at most ${max} characters`);

export const SCRIPT_MAX = 1000;

const common = { id, title: rich(80), script: text(SCRIPT_MAX) };

/** One thing to remember, shown apart from the rest. Copied trainings have them; the editor keeps them. */
const note = text(400).optional();

/**
 * The picture learners see before a video plays: a moment of it chosen on the admin page. It belongs to the video it
 * was taken from (`of`), so a new video starts with its own first picture again.
 */
const thumbnail = z
  .object({ name: stored("webp"), ms: z.number().int().min(0), of: z.string().max(80) })
  .optional();
export type Thumbnail = NonNullable<z.infer<typeof thumbnail>>;

/** The chosen picture of a step's video, if it was taken from this video. */
export const thumbnailOf = (step: { thumbnail?: Thumbnail }, video: string | null | undefined) =>
  video && step.thumbnail?.of === video ? step.thumbnail : null;

/** Counts how often the author wanted a different one, although nothing else changed. */
const take = z.number().int().min(0).max(99).default(0);

const heygenId = z.string().regex(/^[A-Za-z0-9_-]{6,80}$/);
/** The HeyGen avatar look an instructor video is made with, chosen in the editor. Without it, the approved look. */
export const avatarSchema = z.object({
  /** The look's ID, which HeyGen calls avatar_id. */
  id: heygenId,
  /** The avatar (person) and the look (outfit), for the editor. */
  name: text(120),
  look: text(120),
  image: z.url().startsWith("https://").max(2000).nullable(),
  /** Its own voice. Null: the instructor's approved voice, for the instructor's own looks. */
  voice: heygenId.nullable(),
});
export type Avatar = z.infer<typeof avatarSchema>;

/** A question, as a step of a topic, in a knowledge check, or in the final assessment. */
const questionSchema = z.object({
  ...common,
  type: z.literal("question"),
  because: text(600),
  quiz: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("choice"),
      /**
       * Learners choose several answers, with tick boxes, or one, with round buttons. Without it, as many as are
       * right: questions from before it was asked.
       */
      multiple: z.boolean().optional(),
      options: z.array(z.object({ text: text(160), right: z.boolean() })).max(6),
    }),
    z.object({
      type: z.literal("sort"),
      groups: z.tuple([text(40), text(40)]),
      items: z
        .array(z.object({ text: text(120), group: z.union([z.literal(0), z.literal(1)]) }))
        .max(8),
    }),
    z.object({
      type: z.literal("match"),
      /** Learners drag the right sides onto the left ones. */
      pairs: z.array(z.object({ left: text(120), right: text(120) })).max(6),
    }),
  ]),
});
export type DraftQuestion = z.infer<typeof questionSchema>;

export const draftStepSchema = z.discriminatedUnion("type", [
  z.object({
    ...common,
    type: z.literal("animation"),
    /** What the author wants to see, in their own words. */
    wish: text(600),
    /** Empty until the author or Claude has designed it. */
    scene: simpleSceneSchema.nullable(),
    take,
    thumbnail,
  }),
  z.object({
    ...common,
    type: z.literal("instructor"),
    /** Words beside the instructor. */
    bullets: z.array(rich(160)).max(8),
    avatar: avatarSchema.optional(),
    note,
    take,
    thumbnail,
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
    /** Words beside the screenshot. Copied trainings have them; the editor keeps them. */
    bullets: z.array(rich(160)).max(8).optional(),
    note,
  }),
  z.object({
    ...common,
    type: z.literal("video"),
    video: z.object({ name: stored("mp4"), ms: z.number().int().positive() }).nullable(),
    thumbnail,
  }),
  questionSchema,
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
  /** The job role the topic is about, such as "Network Manager", in copied trainings. */
  role: text(80).optional(),
  /**
   * The subsection the topic belongs to. In a section of the introduction, topics that follow each other with the same
   * subsection make it up, and learners see it under the section. In a walkthrough subsection, it is the group of
   * topics, such as "Start here".
   */
  module: text(80).optional(),
  steps: z.array(draftStepSchema).max(40),
});
export type DraftTopic = z.infer<typeof topicSchema>;

export const draftSectionSchema = z.object({
  id,
  title: text(80),
  /**
   * A subsection of the Product Walkthrough, which learners find under that heading and which is published as a
   * walkthrough course of its own. Other sections make up the introduction.
   */
  walkthrough: z.boolean().optional(),
  /** What a walkthrough subsection is about. */
  summary: text(300).optional(),
  topics: z.array(topicSchema).max(40),
  /**
   * The knowledge check at the end of the section: questions that aren't scored. A wrong answer can be tried again,
   * and after `PRACTICE_TRIES` wrong answers learners see the right one.
   */
  practice: z.array(questionSchema).max(10).optional(),
});
export type DraftSection = z.infer<typeof draftSectionSchema>;

export const draftSchema = z.object({
  /** The name of the introduction, if it isn't the training's. */
  title: text(80).optional(),
  summary: text(300),
  /** Who presents, and so the voice. */
  presenter: z.enum(["ava", "sanal"]),
  sections: z.array(draftSectionSchema).max(30),
  /** The final assessment. Learners who pass it get a certificate. */
  assessment: z
    .object({
      passMark: z.number().int().min(1).max(100),
      questions: z.array(questionSchema).max(40),
    })
    .optional(),
});
export type Draft = z.infer<typeof draftSchema>;
export type DraftAssessment = NonNullable<Draft["assessment"]>;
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

/** How many times learners can answer a question of a knowledge check before they see the right answer. */
export const PRACTICE_TRIES = 3;
export const PRACTICE = "Check your understanding";
export const ASSESSMENT = "Final assessment";
export const PASS_MARK = 80;

export const newQuestion = () => newStep("question") as DraftQuestion;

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
          multiple: false,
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

/** The heading that learners see above the walkthrough subsections. */
export const WALKTHROUGH = "Product Walkthrough";

/** Where the job that makes a walkthrough subsection from a Guideflow export is kept, in place of a topic. */
export const GUIDEFLOW_JOB = "guideflow";

/** The sections of the introduction, then the subsections of the walkthrough, in the order learners see them. */
export const inOrder = (sections: DraftSection[]) => [
  ...sections.filter((s) => !s.walkthrough),
  ...sections.filter((s) => s.walkthrough),
];

/** A topic as learners get it. Knowledge checks and the final assessment are topics too. */
export type LessonTopic = DraftTopic & { tries?: number };

/** A question with the title that learners see above it. */
const titled = (questions: DraftQuestion[]) =>
  questions.map((q, i) => ({ ...q, title: q.title.trim() || `Question ${i + 1}` }));

/** The knowledge check of a section, as the last topic of it, or nothing. */
function practiceOf(section: DraftSection): LessonTopic[] {
  if (!section.practice?.length) return [];
  return [
    {
      ...newTopic(PRACTICE),
      id: `${section.id}-check`,
      summary: `Questions about ${section.title.trim() || "this section"}`,
      steps: titled(section.practice),
      tries: PRACTICE_TRIES,
    },
  ];
}

/** Where the editor shows the knowledge check of a section. */
export const checkView = (sectionId: string) => `check:${sectionId}`;

/** The ID of the final assessment's course and topic, and where the editor shows it. */
export const ASSESSMENT_ID = "assessment";

/**
 * The courses that learners get from a draft: the introduction, made of the sections, a walkthrough course for each
 * subsection of the walkthrough, with its topics in groups, and the final assessment. A knowledge check is the last
 * topic of its section.
 */
export function coursesOf(draft: Draft, name: string) {
  const introduction = draft.sections.filter((s) => !s.walkthrough);
  const assessment = draft.assessment?.questions.length ? draft.assessment : null;
  return [
    ...(introduction.length > 0
      ? [
          {
            id: null as string | null,
            kind: "INTRODUCTION" as Kind,
            title: draft.title?.trim() || name,
            summary: draft.summary.trim() || name,
            modules: introduction.flatMap(subsectionsOf),
          },
        ]
      : []),
    ...draft.sections
      .filter((s) => s.walkthrough)
      .map((s) => ({
        id: s.id as string | null,
        kind: "WALKTHROUGH" as Kind,
        title: s.title.trim(),
        summary: s.summary?.trim() || s.title.trim(),
        modules: groupsOf(s).map((g) => ({ ...g, part: null as string | null })),
      })),
    ...(assessment
      ? [
          {
            id: ASSESSMENT_ID as string | null,
            kind: "ASSESSMENT" as Kind,
            title: ASSESSMENT,
            summary: `The final assessment of ${name}`,
            modules: [
              {
                id: ASSESSMENT_ID,
                title: ASSESSMENT,
                part: null as string | null,
                topics: [
                  {
                    ...newTopic(ASSESSMENT),
                    id: ASSESSMENT_ID,
                    summary: `Answer ${assessment.passMark}% of the questions correctly to get your certificate`,
                    passMark: assessment.passMark,
                    steps: titled(assessment.questions),
                  },
                ] as LessonTopic[],
              },
            ],
          },
        ]
      : []),
  ];
}
type Kind = "INTRODUCTION" | "WALKTHROUGH" | "ASSESSMENT";

/** Every topic that learners get, in their order. */
export const lessonTopicsOf = (draft: Draft, name: string) =>
  coursesOf(draft, name).flatMap((c) => c.modules.flatMap((m) => m.topics));

/** A section of the introduction has subsections when one of its topics names one. */
export const hasSubsections = (section: DraftSection) =>
  !section.walkthrough && section.topics.some((t) => t.module?.trim());

/**
 * The modules that learners get from a section of the introduction: the section itself, or each of its subsections,
 * which know their section as `part`.
 */
function subsectionsOf(section: DraftSection) {
  if (!hasSubsections(section)) {
    return [
      {
        id: section.id,
        title: section.title.trim(),
        part: null as string | null,
        topics: [...section.topics, ...practiceOf(section)] as LessonTopic[],
      },
    ];
  }
  return groupsOf(section).map((g) => ({ ...g, part: section.title.trim() as string | null }));
}

/** The topics of a walkthrough subsection, or of a section with subsections, in their groups, in a row. Topics without a group are in one. */
export function groupsOf(section: DraftSection) {
  const groups: { id: string; title: string; topics: LessonTopic[] }[] = [];
  for (const topic of section.topics) {
    const title = topic.module?.trim() || section.title.trim();
    const last = groups.at(-1);
    if (last && last.title === title) last.topics.push(topic);
    else groups.push({ id: `${section.id}-${groups.length}`, title, topics: [topic] });
  }
  const check = practiceOf(section);
  if (check.length > 0) {
    if (groups.length > 0) groups.at(-1)!.topics.push(...check);
    else groups.push({ id: `${section.id}-0`, title: section.title.trim(), topics: check });
  }
  return groups;
}
export const stepsOf = (draft: Draft) => topicsOf(draft).flatMap((t) => t.steps);

/** About how long it takes to say something, in seconds. */
export const secondsOf = (script: string) =>
  Math.round((script.trim().split(/\s+/).filter(Boolean).length / 150) * 60);

export const bulletOf = ({ title, text }: Point) => (text ? `${title}: ${text}` : title);

/** What has to be filled in before a question of a knowledge check or the assessment can be used, or null. */
export const unfinishedQuestion = (question: DraftQuestion) =>
  unfinished({ ...question, title: question.title.trim() || "Question" });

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
        const right = filled.filter((o) => o.right).length;
        if (right === 0) return "Mark the right answer";
        return quiz.multiple === false && right > 1 ? "Mark only one right answer" : null;
      }
      if (quiz.type === "match") {
        const filled = quiz.pairs.filter((p) => p.left.trim() || p.right.trim());
        if (filled.some((p) => !p.left.trim() || !p.right.trim())) return "Fill in both sides";
        if (filled.length < 2) return "Write at least two pairs";
        const rights = filled.map((p) => p.right.trim().toLowerCase());
        return new Set(rights).size < rights.length
          ? "Give each pair a different right side"
          : null;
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
