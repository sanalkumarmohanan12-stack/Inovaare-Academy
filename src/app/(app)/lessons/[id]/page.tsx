import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getLessonForLearner } from "@/lib/courses";
import { requireUser } from "@/lib/session";

/** A short address for a lesson, which NOVI uses. Lessons are shown on their product's page. */
export default function LessonAddress({ params }: PageProps<"/lessons/[id]">) {
  return (
    <Suspense>
      {params.then(({ id }) => (
        <OpenLesson id={id} />
      ))}
    </Suspense>
  );
}

async function OpenLesson({ id }: { id: string }) {
  const user = await requireUser();
  const lesson = await getLessonForLearner(id, user.id);
  if (!lesson) notFound();
  redirect(`/products/${lesson.module.course.product.slug}/${id}`);
  return null;
}
