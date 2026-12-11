import { notFound } from "next/navigation";
import { answerQuestion, completeLesson } from "@/app/actions";
import type { Step } from "@/components/lesson-player/geometry";
import { FRAME } from "@/components/lesson-player/frame";
import { CertificateBar } from "@/components/certificate/certificate-bar";
import { LessonPlayer } from "@/components/lesson-player/player";
import Link from "next/link";
import { getAttempts } from "@/lib/assessment";
import { PRODUCT_NAME } from "@/lib/brand";
import { getLessonForLearner, getOutline, lessonsIn } from "@/lib/courses";
import { db } from "@/lib/db";
import { getLiveAvatarConfig } from "@/lib/liveavatar";
import { quizSchema, viewOf } from "@/lib/quiz";
import { requireUser } from "@/lib/session";

export default async function TopicPage({ params }: PageProps<"/products/[slug]/[lesson]">) {
  const { slug, lesson: id } = await params;
  const user = await requireUser();
  const [lesson, outline] = await Promise.all([
    getLessonForLearner(id, user.id),
    getOutline(slug, user.id),
  ]);
  const lessons = lessonsIn(outline?.courses ?? []);
  const position = lessons.findIndex((l) => l.id === id);
  if (!lesson || position === -1) notFound();
  const complete = lessons.every((l) => l.completed);

  const { course } = lesson.module;
  const attempts = lesson.passMark ? await getAttempts(lesson.id, user.id) : null;
  const passed = attempts?.passed;
  const certificate =
    passed && course.kind === "ASSESSMENT"
      ? await db.certificate.findUnique({
          where: { userId_productId: { userId: user.id, productId: course.product.id } },
          select: { id: true },
        })
      : null;
  const config = getLiveAvatarConfig();
  const media = (name: string) => `/api/media/${name}`;
  const steps = lesson.sections.map((s): Step => ({
    id: s.id,
    kind: s.kind,
    title: s.title,
    narration: s.narration,
    bullets: s.bullets,
    layout: s.layout,
    note: s.note,
    screenshot:
      s.image && s.imageWidth && s.imageHeight
        ? { src: media(s.image), width: s.imageWidth, height: s.imageHeight }
        : null,
    target: s.target.length === 4 ? (s.target as Step["target"]) : null,
    audio: s.audio && media(s.audio),
    video: s.video && media(s.video),
    poster: s.poster ? media(s.poster) : null,
    quiz: s.quiz ? viewOf(quizSchema.parse(s.quiz)) : null,
  }));

  return (
    // On a desktop this side scrolls by itself, so that the topics stay in place. The space at the
    // end keeps the last button clear of NOVI.
    <div className="px-4 pt-4 pb-32 sm:px-6 lg:h-full lg:overflow-y-auto xl:px-8">
      <title>{`${lesson.title} · ${PRODUCT_NAME}`}</title>
      <div className={FRAME}>
        <CertificateBar
          userId={user.id}
          productId={course.product.id}
          slug={outline!.slug}
          name={outline!.name}
          complete={complete}
        />
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-2xl font-bold">{lesson.title}</h1>
          {lesson.role && (
            <p className="rounded-full bg-brand-soft px-3 py-0.5 text-sm font-semibold text-brand-strong">
              {lesson.role}
            </p>
          )}
          {passed && (
            <p className="rounded-lg border border-line bg-surface px-3 py-0.5">
              <strong>You have passed</strong> with {passed.correct} of {passed.total} correct
              answers, on{" "}
              {passed.finishedAt!.toLocaleDateString("en-US", {
                dateStyle: "long",
                timeZone: "UTC",
              })}
              .
            </p>
          )}
          {certificate && !complete && (
            <Link href={`/certificates/${certificate.id}`} className="font-semibold text-accent">
              See your certificate
            </Link>
          )}
          <p className="text-muted sm:ml-auto">
            {course.kind === "INTRODUCTION" ? lesson.module.title : course.title}
          </p>
        </div>

        {steps.length > 0 ? (
          <LessonPlayer
            key={lesson.id}
            lessonId={lesson.id}
            role={lesson.role}
            steps={steps}
            instructor={{
              name: course.instructor.name,
              photo: course.instructor.photo && media(course.instructor.photo),
            }}
            live={!config ? "off" : config.sandbox ? "sandbox" : "live"}
            complete={completeLesson.bind(null, lesson.id)}
            completed={lesson.progress.length > 0}
            answer={answerQuestion.bind(null, lesson.id)}
            passMark={lesson.passMark}
            tries={lesson.tries}
            answered={Object.fromEntries(
              lesson.sections
                .filter((s) => attempts && s.order in attempts.answers)
                .map((s) => [s.id, attempts!.answers[s.order]]),
            )}
            next={lessons[position + 1]?.title ?? null}
          />
        ) : (
          <p className="mt-6 text-muted">This topic has no steps yet.</p>
        )}
      </div>
    </div>
  );
}
