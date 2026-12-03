import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { listCourses } from "@/lib/courses";

export default function HomePage() {
  return (
    <>
      <h1 className="max-w-2xl text-4xl font-bold sm:text-5xl">
        Learn from an instructor you can interrupt
      </h1>
      <p className="mt-5 max-w-xl text-lg text-muted">
        An AI instructor teaches each lesson live on video. Ask a question out
        loud or type it, and get an answer before you move on.
      </p>
      <section className="mt-14" aria-labelledby="courses">
        <h2 id="courses" className="text-2xl font-bold">
          Courses
        </h2>
        <Suspense fallback={<Loading />}>
          <CourseList />
        </Suspense>
      </section>
    </>
  );
}

async function CourseList() {
  await connection();
  const courses = await listCourses();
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
            <h3 className="text-xl font-bold">
              <Link
                href={`/courses/${course.slug}`}
                className="after:absolute after:inset-0"
              >
                {course.title}
              </Link>
            </h3>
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
