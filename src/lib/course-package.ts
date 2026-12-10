import { z } from "zod";
import { quizSchema } from "./quiz";
import { fitsRich } from "./rich-text";

// The format of a course: what `npm run course:import` reads, and the rules a step has to follow.
// The admin tool should check its forms with the same schemas. See docs/admin-tool.md.

const line = (max: number) => z.string().trim().min(1).max(max);
/** A line that may be formatted (see rich-text.ts): its words count, not the formatting. */
const richLine = (max: number) =>
  z.string().trim().min(1).refine(fitsRich(max), `Use at most ${max} characters`);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and hyphens");

/** [left, top, right, bottom], each from 0 to 1 of the screenshot. */
export const targetSchema = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .refine(
    ([left, top, right, bottom]) =>
      left >= 0 && top >= 0 && right <= 1 && bottom <= 1 && left < right && top < bottom,
    "The target must be an area inside the screenshot",
  );

export const stepSchema = z
  .object({
    kind: z.enum(["CARD", "LOOK", "CLICK", "QUIZ"]),
    title: richLine(80),
    /** In a scene that asks a question, the answer is on a new line. It is shown when the learner has had time to think. */
    narration: line(1000),
    bullets: z.array(richLine(160)).max(8).default([]),
    /** How a card shows its bullets. See CardLayout in the database schema. */
    layout: z.enum(["POINTS", "CHAIN", "CYCLE", "GRID", "SCENE"]).default("POINTS"),
    note: line(400).optional(),
    /** In a package, a path next to course.json. */
    image: z.string().optional(),
    target: targetSchema.optional(),
    audio: z.string().optional(),
    /** The instructor on video, or an animated scene (MP4), with the narration. It is played instead of the audio. */
    video: z.string().optional(),
    /** A picture from the video (WebP), shown before it plays. */
    poster: z.string().optional(),
    /** Length of the video, or of the audio. */
    audioMs: z.number().int().positive().optional(),
    /** The answers to a question. The question is the narration, and its picture is the image. */
    quiz: quizSchema.optional(),
  })
  .superRefine((step, ctx) => {
    const need = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if ((step.kind === "LOOK" || step.kind === "CLICK") && !step.image)
      need("image", "This step needs a screenshot");
    if ((step.kind === "QUIZ") !== Boolean(step.quiz)) need("quiz", "Only a question has answers");
    if (step.quiz?.type === "spot" && !step.image) need("image", "This question needs a picture");
    if (step.kind === "CLICK" && !step.target) need("target", "Mark the place to click");
    if (step.video && step.kind !== "CARD") need("video", "Only a card can have a video");
    if (step.layout !== "POINTS" && step.kind !== "CARD") {
      need("layout", "Only a card can have a layout");
    }
    if (step.layout === "SCENE") {
      if (!step.video) need("video", "A scene needs its video");
      if (step.bullets.length > 0) need("bullets", "A scene has no bullets");
    } else if (step.layout !== "POINTS") {
      if (step.bullets.length < 2) need("bullets", "This layout needs at least two bullets");
      if (step.bullets.some((b) => !b.includes(" – "))) {
        need("bullets", "In this layout, write each bullet as: Name – description");
      }
    }
    if (step.target && !step.image) need("image", "A target needs a screenshot");
  });

const lessonSchema = z
  .object({
    slug,
    title: line(80),
    summary: line(200),
    /** The job role the lesson is about. Leave it out if the lesson is for everyone. */
    role: line(40).optional(),
    /** For an assessment: the percentage of questions that have to be answered correctly. */
    passMark: z.number().int().min(1).max(100).optional(),
    steps: z.array(stepSchema).min(1),
  })
  .superRefine(({ passMark, steps }, ctx) => {
    if (!passMark) return;
    const quizzes = steps.flatMap((s) => s.quiz ?? []);
    if (quizzes.length === 0) {
      ctx.addIssue({ code: "custom", path: ["passMark"], message: "There are no questions" });
    }
    // The browser knows the places to find, so it would be easy to cheat.
    if (quizzes.some((q) => q.type === "spot")) {
      ctx.addIssue({
        code: "custom",
        path: ["steps"],
        message: "An assessment can't have a spot question",
      });
    }
  });

export const coursePackageSchema = z
  .object({
    /** Slugs of a product and an instructor that exist in the database. */
    product: slug,
    instructor: slug,
    slug,
    /** An introduction comes before the product's walkthroughs. */
    kind: z.enum(["INTRODUCTION", "WALKTHROUGH"]).default("WALKTHROUGH"),
    title: line(80),
    summary: line(300),
    order: z.number().int().nonnegative(),
    published: z.boolean(),
    modules: z.array(z.object({ title: line(80), lessons: z.array(lessonSchema).min(1) })).min(1),
  })
  .superRefine(({ modules }, ctx) => {
    const seen = new Set<string>();
    for (const { slug } of modules.flatMap((m) => m.lessons)) {
      if (seen.has(slug)) {
        ctx.addIssue({ code: "custom", message: `Two lessons have the slug "${slug}"` });
      }
      seen.add(slug);
    }
  });

export type CoursePackage = z.infer<typeof coursePackageSchema>;

/** An instructor's folder has an instructor.json and a photo. A square one, with the face in the middle, is best. */
export const instructorPackageSchema = z.object({
  slug,
  name: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(100),
  persona: z.string().trim().min(1).max(1000),
  photo: z.string().optional(),
});
