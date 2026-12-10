// Makes an editable copy of an imported training, as a new tile on the admin page. The original isn't changed.
//   npm run training:copy -- delegation-oversight "Delegation Oversight 1" --icon handOver
//   npm run training:copy -- --remove delegation-oversight-1
//   npm run training:copy -- --refresh delegation-oversight-1 delegation-oversight
// The copy is laid out as the original: the modules of the introduction become its sections, each walkthrough course
// a subsection of the Product Walkthrough with its modules, and each lesson a topic. Its recordings and videos are
// the original's, marked as made, so that nothing is made or paid for again until a step is changed. Learners
// don't see the copy until it is published. --remove takes a copy away again, with everything published from it.
// --refresh makes an existing copy the same as its original again: its draft is rebuilt, and the author's changes to it
// are replaced. The tile, its look and its address stay.

import "dotenv/config";
import { db } from "../src/lib/db";
import { draftSchema, newId, type Draft, type DraftStep } from "../src/lib/studio/draft";
import { needsOf } from "../src/lib/studio/jobs";
import { quizSchema } from "../src/lib/quiz";

/** Copied recordings weren't made this month, so they don't count towards the monthly limit of HeyGen video. */
const LONG_AGO = new Date("2000-01-01T00:00:00Z");

async function load(from: string) {
  const source = await db.product.findUnique({
    where: { slug: from },
    include: {
      training: { select: { id: true } },
      courses: {
        orderBy: [{ order: "asc" }],
        include: {
          instructor: { select: { slug: true } },
          modules: {
            orderBy: { order: "asc" },
            include: {
              lessons: {
                orderBy: { order: "asc" },
                include: { sections: { orderBy: { order: "asc" } } },
              },
            },
          },
        },
      },
    },
  });
  if (!source) throw new Error(`There is no tile ${from}.`);
  if (source.training) throw new Error(`${source.name} was made on the admin page already.`);
  if (source.courses.length === 0) throw new Error(`${source.name} has no courses.`);
  return source;
}

async function copy(from: string, name: string, icon: string) {
  const source = await load(from);
  const slug = name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (await db.product.findFirst({ where: { OR: [{ slug }, { name }] } })) {
    throw new Error(`There is a tile called ${name} already.`);
  }
  const { checked, jobs, notes } = build(source, name);

  const last = await db.product.aggregate({
    where: { section: source.section },
    _max: { order: true },
  });
  const training = await db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name,
        slug,
        section: source.section,
        icon,
        hidden: true,
        order: (last._max.order ?? 0) + 1,
        training: { create: { draft: checked } },
      },
      include: { training: { select: { id: true } } },
    });
    await markMade(tx, jobs, product.training!.id);
    return product.training!;
  });
  console.log(
    `${name} (/admin/${slug}): ${summaryOf(checked, jobs.length, notes.kept)} Training ${training.id}.`,
  );
}

/** Makes a copy the same as its original again. Its published version, if any, stays until it is published again. */
async function refresh(slug: string, from: string) {
  const product = await db.product.findUnique({ where: { slug }, include: { training: true } });
  if (!product?.training) throw new Error(`${slug} isn't a training made on the admin page.`);
  const source = await load(from);
  const { checked, jobs, notes } = build(source, product.name);
  const { training } = product;
  await db.$transaction(async (tx) => {
    const { count } = await tx.training.updateMany({
      where: { id: training.id, version: training.version },
      data: { draft: checked, version: training.version + 1 },
    });
    if (count === 0)
      throw new Error("Someone saved the copy just now. Nothing changed; try again.");
    await markMade(tx, jobs, training.id);
  });
  console.log(
    `${product.name} (/admin/${slug}) is like ${source.name} again: ${summaryOf(checked, jobs.length, notes.kept)}`,
  );
}

const summaryOf = (draft: Draft, reused: number, notes: number) => {
  const steps = draft.sections.flatMap((s) => s.topics).flatMap((t) => t.steps);
  return (
    `${draft.sections.length} sections, ${draft.sections.reduce((n, s) => n + s.topics.length, 0)} topics, ` +
    `${steps.length} steps, ${reused} recordings and videos reused, ${notes} notes.`
  );
};

type Need = ReturnType<typeof needsOf>[number];
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** The recordings and videos of the copy, made from the original's files. */
async function markMade(
  tx: Tx,
  jobs: { need: Need; made: { file: string; ms: number } }[],
  trainingId: string,
) {
  for (const { need, made } of jobs) {
    const done = {
      kind: need.kind,
      status: "DONE",
      input: need.input,
      output: made,
      progress: 100,
      trainingId,
      createdAt: LONG_AGO,
      finishedAt: LONG_AGO,
    } as const;
    // A job with the same key is the same recording, made for another training.
    await tx.studioJob.upsert({
      where: { id: need.key },
      create: { id: need.key, ...done },
      update: {},
    });
  }
}

/** The draft of a copy of `source`, and what of it is made already. */
function build(source: Awaited<ReturnType<typeof load>>, name: string) {
  // The introduction first, then the walkthrough, as learners see them.
  const courses = [...source.courses].sort(
    (a, b) =>
      Number(a.kind !== "INTRODUCTION") - Number(b.kind !== "INTRODUCTION") || a.order - b.order,
  );
  const presenter = courses.some((c) => c.instructor.slug === "sanal") ? "sanal" : "ava";
  /** The file of each step, to mark as made. */
  const files = new Map<string, { file: string; ms: number }>();
  const notes = { kept: 0 };

  const introduction = courses.filter((c) => c.kind === "INTRODUCTION");
  const walkthrough = courses.filter((c) => c.kind !== "INTRODUCTION");
  const draft: Draft = {
    ...(introduction.length === 1 && { title: introduction[0].title.slice(0, 80) }),
    summary: (courses[0].summary || source.name).slice(0, 300),
    presenter,
    sections: [
      // Each module of the introduction is a section.
      ...introduction.flatMap((course) =>
        course.modules.map((module) => ({
          id: newId(),
          title: module.title.slice(0, 80),
          topics: module.lessons.map((lesson) => topicOf(lesson)),
        })),
      ),
      // Each walkthrough course is a subsection of the Product Walkthrough, its modules groups of topics.
      ...walkthrough.map((course) => ({
        id: newId(),
        title: course.title.slice(0, 80),
        walkthrough: true,
        summary: course.summary.slice(0, 300),
        topics: course.modules.flatMap((module) =>
          module.lessons.map((lesson) => ({
            ...topicOf(lesson),
            module: module.title.slice(0, 80),
          })),
        ),
      })),
    ],
  };

  type Lesson = (typeof courses)[number]["modules"][number]["lessons"][number];
  function topicOf(lesson: Lesson): Draft["sections"][number]["topics"][number] {
    return {
      id: newId(),
      title: lesson.title.slice(0, 80),
      summary: lesson.summary.slice(0, 200),
      brief: "",
      check: [],
      passMark: lesson.passMark,
      ...(lesson.role && { role: lesson.role }),
      steps: lesson.sections.map((s): DraftStep => {
        const common = { id: newId(), title: s.title, script: s.narration };
        const note = s.note ? { note: s.note } : {};
        if (s.note) notes.kept++;
        if (s.kind === "CLICK" || s.kind === "LOOK") {
          if (s.audio && s.audioMs) files.set(common.id, { file: s.audio, ms: s.audioMs });
          return {
            ...common,
            type: "screen",
            image: { name: s.image!, width: s.imageWidth!, height: s.imageHeight! },
            target: s.target.length === 4 ? (s.target as [number, number, number, number]) : null,
            click: s.kind === "CLICK",
            ...(s.bullets.length > 0 && { bullets: s.bullets }),
            ...note,
          };
        }
        if (s.kind === "CARD" && s.layout === "SCENE" && s.video && s.audioMs) {
          return { ...common, type: "video", video: { name: s.video, ms: s.audioMs } };
        }
        if (s.kind === "CARD") {
          const file = s.video ?? s.audio;
          if (file && s.audioMs) files.set(common.id, { file, ms: s.audioMs });
          return { ...common, type: "instructor", bullets: s.bullets, take: 0, ...note };
        }
        // A knowledge check: the same question, as a question step.
        if (s.kind === "QUIZ" && s.quiz) {
          const { because, audio: _audio, ...quiz } = quizSchema.parse(s.quiz);
          if (quiz.type === "choice") {
            const options = quiz.options.map((o) => ({ text: o.text, right: Boolean(o.right) }));
            return { ...common, type: "question", because, quiz: { ...quiz, options } };
          }
          if (quiz.type === "sort" || quiz.type === "match") return { ...common, type: "question", because, quiz };
        }
        throw new Error(`${lesson.title}: steps of the kind ${s.kind} can't be copied yet.`);
      }),
    };
  }
  const checked = draftSchema.parse(draft);

  // What each step needs, already made from the original's files.
  const jobs = checked.sections.flatMap((section) =>
    section.topics
      .flatMap((t) => t.steps)
      .flatMap((step) => {
        const made = files.get(step.id);
        if (!made) return [];
        const [need] = needsOf(step, presenter, { training: name, section: section.title });
        return need ? [{ need, made }] : [];
      }),
  );

  return { checked, jobs, notes };
}

/** Takes a copy away again, with what was published from it. Imported tiles are refused. */
async function remove(slug: string) {
  const product = await db.product.findUnique({
    where: { slug },
    include: { training: true, courses: { select: { id: true } } },
  });
  if (!product) throw new Error(`There is no tile ${slug}.`);
  if (!product.training)
    throw new Error(`${product.name} wasn't made on the admin page, so it stays.`);
  const own = product.training.courseId;
  if (product.courses.some((c) => c.id !== own)) {
    throw new Error(`${product.name} has imported courses, so it stays.`);
  }
  await db.$transaction(async (tx) => {
    // Jobs made for this training. Their files stay in the media folder.
    await tx.studioJob.deleteMany({ where: { trainingId: product.training!.id } });
    await tx.training.delete({ where: { id: product.training!.id } });
    if (own) await tx.course.delete({ where: { id: own } });
    await tx.product.delete({ where: { id: product.id } });
  });
  console.log(`Removed ${product.name}. Its folder in Product, if any, is left for you to delete.`);
}

async function main() {
  const args = process.argv.slice(2);
  const option = (flag: string) => {
    const i = args.indexOf(flag);
    return i === -1 ? null : (args.splice(i, 2)[1] ?? null);
  };
  const removing = option("--remove");
  if (removing) return remove(removing);
  const refreshing = option("--refresh");
  if (refreshing) {
    if (!args[0]) throw new Error("Usage: npm run training:copy -- --refresh <copy> <original>");
    return refresh(refreshing, args[0]);
  }
  /** A name in DRAWINGS, in src/components/topic-icons.tsx. */
  const icon = option("--icon") ?? "book";
  const [from, name] = args;
  if (!from || !name)
    throw new Error('Usage: npm run training:copy -- <tile> "<New name>" [--icon name]');
  await copy(from, name.trim(), icon);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
