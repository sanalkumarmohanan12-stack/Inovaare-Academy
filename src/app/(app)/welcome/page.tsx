import type { Metadata } from "next";
import Link from "next/link";
import { CourseList } from "@/components/course-list";
import { PEAKS, PEAKS_VIEWBOX, PRODUCT_NAME } from "@/lib/brand";
import { listCourses, listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { requireUser } from "@/lib/session";
import { Novi } from "./novi";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const user = await requireUser();
  const [enrolled, courses, topics] = await Promise.all([
    listEnrolledCourses(user.id),
    listCourses(),
    suggestTopics(user.id),
  ]);
  const name = firstName(user.name);
  const current = enrolled.find((c) => c.next);
  const unenrolled = courses.filter((c) => !enrolled.some((e) => e.slug === c.slug));

  return (
    // The space at the bottom lets people scroll the last course clear of NOVI.
    <div className="pb-36">
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-brand to-stage px-6 py-10 text-white sm:px-12 sm:py-16">
        <svg
          aria-hidden="true"
          viewBox={PEAKS_VIEWBOX}
          className="absolute -right-12 -bottom-9 hidden w-104 fill-white/10 md:block"
        >
          <path d={PEAKS} />
        </svg>
        <div className="relative max-w-xl">
          <h1 className="text-4xl font-bold wrap-break-word sm:text-5xl">Welcome, {name}</h1>
          <p className="mt-4 text-lg">
            {current?.next ? (
              <>
                Your next lesson is <strong>{current.next.title}</strong>, in {current.title}.
              </>
            ) : (
              `Learn with a live AI instructor on ${PRODUCT_NAME}. Choose a course, or tell NOVI what you want to learn.`
            )}
          </p>
          <Link
            href={current?.next ? `/lessons/${current.next.id}` : "/courses"}
            className="mt-7 inline-flex min-h-12 items-center rounded-lg bg-white px-6 font-semibold text-brand transition-colors hover:bg-brand-soft focus-visible:outline-white"
          >
            {!current ? "Browse courses" : current.completed ? "Continue learning" : "Start lesson"}
          </Link>
        </div>
      </section>

      {unenrolled.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">Courses you can start</h2>
          <CourseList courses={unenrolled} />
        </section>
      )}

      <Novi name={name} topics={topics} />
    </div>
  );
}
