import Link from "next/link";
import { notFound } from "next/navigation";
import { completeLesson } from "@/app/actions";
import { Classroom } from "@/components/classroom";
import { PRODUCT_NAME } from "@/lib/brand";
import { getLessonForLearner } from "@/lib/courses";
import { getLiveAvatarConfig } from "@/lib/liveavatar";
import { requireUser } from "@/lib/session";

export default async function LessonPage({ params }: PageProps<"/lessons/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const lesson = await getLessonForLearner(id, user.id);
  if (!lesson) notFound();

  const { course } = lesson.module;
  const config = getLiveAvatarConfig();

  return (
    <>
      <title>{`${lesson.title} · ${PRODUCT_NAME}`}</title>
      <Link
        href={`/courses/${course.slug}`}
        className="font-semibold text-brand underline-offset-4 hover:underline"
      >
        {course.title}
      </Link>
      <h1 className="mt-2 text-3xl font-bold">{lesson.title}</h1>

      <Classroom
        key={lesson.id}
        lessonId={lesson.id}
        instructorName={course.instructor.name}
        sections={lesson.sections.map(({ id, title, narration }) => ({
          id,
          title,
          narration,
        }))}
        availability={!config ? "off" : config.sandbox ? "sandbox" : "live"}
      />

      <form
        action={completeLesson.bind(null, lesson.id)}
        className="mt-10 border-t border-line pt-6"
      >
        <button className="btn">
          {lesson.progress.length > 0 ? "Go to next lesson" : "Complete lesson"}
        </button>
      </form>
    </>
  );
}
