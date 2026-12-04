import type { Metadata } from "next";
import Link from "next/link";
import { listEnrolledCourses } from "@/lib/courses";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My learning" };

export default async function DashboardPage() {
  const user = await requireUser();
  const courses = await listEnrolledCourses(user.id);

  return (
    <>
      <h1 className="text-3xl font-bold">My learning</h1>
      {courses.length === 0 ? (
        <div className="mt-6">
          <p className="text-muted">A course appears here when you complete its first lesson.</p>
          <Link href="/welcome" className="btn mt-5">
            Go to the library
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-5">
          {courses.map((course) => (
            <li
              key={course.slug}
              className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold">
                  <Link href={`/courses/${course.slug}`} className="hover:text-brand">
                    {course.title}
                  </Link>
                </h2>
                <progress
                  className="progress mt-4 max-w-md"
                  value={course.completed}
                  max={course.total || 1}
                  aria-label={`Progress in ${course.title}`}
                />
                <p className="mt-1 text-sm text-muted">
                  {course.completed} of {course.total} lessons complete
                </p>
              </div>
              {course.next ? (
                <Link href={`/lessons/${course.next.id}`} className="btn">
                  {course.completed ? "Continue" : "Start"}
                </Link>
              ) : (
                <Link href={`/courses/${course.slug}`} className="btn-quiet">
                  Review
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
