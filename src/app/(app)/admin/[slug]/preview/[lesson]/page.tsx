import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { answerInPreview } from "@/app/(app)/admin/actions";
import { Glyph } from "@/components/admin/ui";
import type { Step } from "@/components/lesson-player/geometry";
import { FRAME } from "@/components/lesson-player/frame";
import { LessonPlayer } from "@/components/lesson-player/player";
import { Topics } from "@/components/topics";
import { db } from "@/lib/db";
import { quizSchema, viewOf } from "@/lib/quiz";
import { requireAdmin } from "@/lib/session";
import { coursesOf, secondsOf, unfinished, type LessonTopic } from "@/lib/studio/draft";
import { statesOf } from "@/lib/studio/jobs";
import { getTrainingOf, toSection } from "@/lib/studio/training";

export const metadata: Metadata = { title: "Preview" };

const media = (name: string) => `/api/media/${name}`;

const minutesOf = (topic: LessonTopic) =>
  Math.max(1, Math.round(topic.steps.reduce((sum, s) => sum + secondsOf(s.script), 0) / 60));

/** A draft as learners will see it. Nothing that happens here is stored. */
export default async function PreviewPage({ params }: PageProps<"/admin/[slug]/preview/[lesson]">) {
  await requireAdmin();
  const { slug, lesson: topicId } = await params;
  const training = await getTrainingOf(slug);
  if (!training) notFound();
  const { draft, product } = training;
  const courses = coursesOf(draft, product.name);
  // Topics, knowledge checks and the final assessment, as learners get them.
  const topics = courses.flatMap((c) => c.modules.flatMap((m) => m.topics));
  const position = topics.findIndex((t) => t.id === topicId);
  if (position === -1) redirect(`/admin/${slug}`);
  const topic = topics[position];
  const next = topics[position + 1];
  const course = courses.find((c) => c.modules.some((m) => m.topics.includes(topic)))!;
  const place =
    course.kind === "INTRODUCTION"
      ? course.modules.find((m) => m.topics.includes(topic))!.title
      : course.title;
  const [states, instructor] = await Promise.all([
    statesOf(draft, product.name),
    db.instructor.findUnique({ where: { slug: draft.presenter } }),
  ]);

  const ready = topic.steps.filter((s) => !unfinished(s));
  const steps = ready.map((step, i): Step => {
    const s = toSection(step, states[step.id], i + 1);
    return {
      id: step.id,
      kind: s.kind,
      title: s.title,
      narration: s.narration,
      bullets: s.bullets,
      layout: s.layout,
      note: null,
      screenshot: s.image
        ? { src: media(s.image), width: s.imageWidth!, height: s.imageHeight! }
        : null,
      target: s.target.length === 4 ? (s.target as Step["target"]) : null,
      audio: s.audio && media(s.audio),
      video: s.video && media(s.video),
      poster: s.poster ? media(s.poster) : null,
      quiz: s.quiz ? viewOf(quizSchema.parse(s.quiz)) : null,
    };
  });
  const left = topic.steps.length - ready.length;
  const open = ready.filter((s) => states[s.id]?.state !== "ready").length;

  async function complete() {
    "use server";
    await requireAdmin();
    redirect(next ? `/admin/${slug}/preview/${next.id}` : `/admin/${slug}`);
  }

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none lg:flex-row">
      <Topics
        base={`/admin/${slug}/preview`}
        outline={{
          slug,
          name: product.name,
          // As learners will see it: the introduction's sections, then the walkthrough's subsections.
          courses: courses.map((course) => ({
            id: course.id ?? training.id,
            slug: course.id ?? slug,
            title: course.title || "Subsection without a name",
            kind: course.kind,
            modules: course.modules.map((m) => ({
              id: m.id,
              title: m.title || "Section without a name",
              part: m.part === null ? null : m.part || "Section without a name",
              lessons: m.topics.map((t) => ({
                id: t.id,
                title: t.title || "Topic without a name",
                role: t.role ?? null,
                minutes: minutesOf(t),
                completed: false,
              })),
            })),
          })),
        }}
      />
      <div className="min-w-0 flex-1 px-4 pt-4 pb-8 sm:px-6 lg:h-full lg:overflow-y-auto xl:px-8">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#e3c878]/50 bg-[#e3c878]/15 px-4 py-2">
          <p className="mr-auto">
            <strong>Preview.</strong> Nothing is stored here.
            {left > 0 && ` ${left} unfinished ${left === 1 ? "step is" : "steps are"} left out.`}
            {open > 0 &&
              ` ${open} ${open === 1 ? "step doesn't" : "steps don't"} have a video or voice yet.`}
          </p>
          <Link
            href={`/admin/${slug}`}
            className="inline-flex min-h-9 items-center gap-1 font-semibold text-accent"
          >
            <Glyph name="back" className="size-4.5" />
            Back to editing
          </Link>
        </div>
        <div className={FRAME}>
          <div className="flex flex-wrap items-baseline gap-x-4">
            <h1 className="text-2xl font-bold">{topic.title || "Topic without a name"}</h1>
            <p className="text-muted sm:ml-auto">{place}</p>
          </div>
          {steps.length > 0 ? (
            <LessonPlayer
              key={`${topic.id} ${training.version}`}
              lessonId={topic.id}
              role={null}
              steps={steps}
              instructor={{
                name: instructor?.name ?? "Ava",
                photo: instructor?.photo ? media(instructor.photo) : null,
              }}
              live="off"
              complete={complete}
              completed={false}
              answer={answerInPreview.bind(null, training.id)}
              passMark={null}
              tries={topic.tries ?? null}
              answered={{}}
              next={next?.title ?? null}
            />
          ) : (
            <p className="mt-6 text-muted">This topic has no finished steps yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
