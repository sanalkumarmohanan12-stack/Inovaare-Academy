import Link from "next/link";
import type { listCourses } from "@/lib/courses";

type Props = {
  courses: Awaited<ReturnType<typeof listCourses>>;
  /** The learner's enrolled courses. */
  progress: { slug: string; completed: number; total: number }[];
};

export function CourseList({ courses, progress }: Props) {
  if (courses.length === 0) {
    return <p className="mt-4 text-muted">No courses are published yet.</p>;
  }
  return (
    <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {courses.map((course) => {
        const lessons = course.modules.reduce((n, m) => n + m._count.lessons, 0);
        const mine = progress.find((p) => p.slug === course.slug);
        return (
          <li
            key={course.id}
            className="relative flex flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-brand"
          >
            <h2 className="text-xl font-bold">
              <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0">
                {course.title}
              </Link>
            </h2>
            <p className="mt-1.5 mb-5 text-muted">{course.summary}</p>
            <div className="mt-auto">
              {mine && (
                <progress
                  className="progress mb-1.5"
                  value={mine.completed}
                  max={mine.total || 1}
                  aria-label={`Progress in ${course.title}`}
                />
              )}
              <p className="text-sm font-semibold">
                {mine
                  ? `${mine.completed} of ${mine.total} lessons complete`
                  : `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
