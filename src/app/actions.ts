"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { enroll, getLessonForLearner, getOutline, lessonsIn } from "@/lib/courses";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

/** Marks a lesson complete, then opens the product's next one (or its page after the last). */
export async function completeLesson(lessonId: string) {
  const user = await requireUser();
  const lesson = await getLessonForLearner(lessonId, user.id);
  if (!lesson) throw new Error("Lesson not found");
  const { course } = lesson.module;

  const key = { userId: user.id, lessonId };
  await enroll(course.id, user.id);
  await db.lessonProgress.upsert({
    where: { userId_lessonId: key },
    create: key,
    update: {},
  });

  const product = `/products/${course.product.slug}`;
  const outline = await getOutline(course.product.slug, user.id);
  const lessons = lessonsIn(outline?.courses ?? []);
  const next = lessons[lessons.findIndex((l) => l.id === lessonId) + 1];
  // The list of topics stays on screen, so it has to learn about the progress.
  revalidatePath("/products/[slug]", "layout");
  redirect(next ? `${product}/${next.id}` : product);
}
