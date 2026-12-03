import Link from "next/link";
import { notFound } from "next/navigation";
import { enroll } from "@/app/actions";
import { PRODUCT_NAME } from "@/lib/brand";
import { getCourse } from "@/lib/courses";
import { requireUser } from "@/lib/session";

export default async function CoursePage({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const user = await requireUser();
  const course = await getCourse(slug, user.id);
  if (!course) notFound();

  const lessons = course.modules.flatMap((m) => m.lessons);
  const next = lessons.find((l) => !l.completed);

  return (
    <div className="grid gap-10 lg:grid-cols-[2fr_3fr]">
      <title>{`${course.title} · ${PRODUCT_NAME}`}</title>
      <div>
        <Link
          href={`/products/${course.product.slug}`}
          className="font-semibold text-brand underline-offset-4 hover:underline"
        >
          {course.product.name}
        </Link>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{course.title}</h1>
        <p className="mt-4 text-lg text-muted">{course.summary}</p>
        <p className="mt-4">
          Taught by <strong>{course.instructor.name}</strong>,{" "}
          {course.instructor.title} (AI)
        </p>
        <div className="mt-8">
          {!course.enrolled ? (
            <form action={enroll.bind(null, course.slug)}>
              <button className="btn">Enroll and start</button>
            </form>
          ) : next ? (
            <Link href={`/lessons/${next.id}`} className="btn">
              {next === lessons[0] ? "Start first lesson" : "Continue"}
            </Link>
          ) : (
            lessons.length > 0 && (
              <p className="font-semibold text-brand">
                You&apos;ve completed this course.
              </p>
            )
          )}
        </div>
      </div>

      <div className="space-y-8">
        {course.modules.map((module) => (
          <section key={module.id} aria-labelledby={module.id}>
            <h2 id={module.id} className="text-xl font-bold">
              {module.title}
            </h2>
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
              {module.lessons.map((lesson) => (
                <li key={lesson.id} className="flex justify-between gap-4 p-5">
                  <div>
                    <h3 className="font-semibold">
                      {course.enrolled ? (
                        <Link
                          href={`/lessons/${lesson.id}`}
                          className="text-brand underline-offset-4 hover:underline"
                        >
                          {lesson.title}
                        </Link>
                      ) : (
                        lesson.title
                      )}
                    </h3>
                    <p className="mt-1 text-muted">{lesson.summary}</p>
                  </div>
                  {lesson.completed && (
                    <span className="h-fit rounded-md bg-brand-soft px-2 py-1 text-sm font-semibold text-brand-strong">
                      Complete
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
