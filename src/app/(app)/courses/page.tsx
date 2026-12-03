import type { Metadata } from "next";
import Link from "next/link";
import { listCourses } from "@/lib/courses";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  await requireUser();
  const courses = await listCourses();
  return (
    <>
      <h1 className="text-3xl font-bold">Courses</h1>
      <CourseList courses={courses} />
    </>
  );
}

function CourseList({ courses }: { courses: Awaited<ReturnType<typeof listCourses>> }) {
  if (courses.length === 0) {
    return <p className="mt-4 text-muted">No courses are published yet.</p>;
  }
  return (
    <ul className="mt-6 grid gap-5 md:grid-cols-2">
      {courses.map((course) => {
        const lessons = course.modules.reduce((n, m) => n + m._count.lessons, 0);
        return (
          <li
            key={course.id}
            className="relative rounded-xl border border-line bg-surface p-6 transition-colors hover:border-brand"
          >
            <h2 className="text-xl font-bold">
              <Link
                href={`/courses/${course.slug}`}
                className="after:absolute after:inset-0"
              >
                {course.title}
              </Link>
            </h2>
            <p className="mt-2 text-muted">{course.summary}</p>
            <p className="mt-5 text-sm font-semibold">
              {lessons} {lessons === 1 ? "lesson" : "lessons"} with{" "}
              {course.instructor.name}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
