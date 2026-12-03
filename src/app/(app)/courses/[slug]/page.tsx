import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { findCoursePage } from "@/lib/courses";
import { requireUser } from "@/lib/session";

/** Opens the learner's next lesson in a course. Courses are shown on their product's page. */
export default function CourseAddress({ params }: PageProps<"/courses/[slug]">) {
  return (
    <Suspense>
      {params.then(({ slug }) => (
        <OpenCourse slug={slug} />
      ))}
    </Suspense>
  );
}

async function OpenCourse({ slug }: { slug: string }) {
  const user = await requireUser();
  const href = await findCoursePage(slug, user.id);
  if (!href) notFound();
  redirect(href);
  return null;
}
