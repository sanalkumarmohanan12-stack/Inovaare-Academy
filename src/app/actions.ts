"use server";

import { redirect } from "next/navigation";
import { getCourse, getLessonForLearner } from "@/lib/courses";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export async function enroll(courseSlug: string) {
  const user = await requireUser();
  const course = await getCourse(courseSlug, user.id);
  if (!course) throw new Error("Course not found");

  const key = { userId: user.id, courseId: course.id };
  await db.enrollment.upsert({
    where: { userId_courseId: key },
    create: key,
    update: {},
  });

  const first = course.modules.flatMap((m) => m.lessons)[0];
  redirect(first ? `/lessons/${first.id}` : `/courses/${course.slug}`);
}

/** Marks a lesson complete, then opens the next one (or the course page after the last). */
export async function completeLesson(lessonId: string) {
  const user = await requireUser();
  const lesson = await getLessonForLearner(lessonId, user.id);
  if (!lesson) throw new Error("Lesson not found");

  const key = { userId: user.id, lessonId };
  await db.lessonProgress.upsert({
    where: { userId_lessonId: key },
    create: key,
    update: {},
  });

  const { slug } = lesson.module.course;
  const course = await getCourse(slug, user.id);
  const lessons = course?.modules.flatMap((m) => m.lessons) ?? [];
  const next = lessons[lessons.findIndex((l) => l.id === lessonId) + 1];
  redirect(next ? `/lessons/${next.id}` : `/courses/${slug}`);
}
