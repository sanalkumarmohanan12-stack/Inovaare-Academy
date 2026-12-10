import "server-only";
import type { CourseKind, Prisma } from "@/generated/prisma/client";
import type { CoursePackage } from "./course-package";
import { db } from "./db";

export type LessonData = {
  slug: string;
  /** The order of its module. */
  moduleOrder: number;
  data: {
    title: string;
    summary: string;
    role: string | null;
    passMark: number | null;
    /** For a knowledge check. */
    tries?: number | null;
    order: number;
  };
  sections: Prisma.LessonSectionCreateWithoutLessonInput[];
};

type Details = Pick<
  CoursePackage,
  "slug" | "product" | "instructor" | "title" | "summary" | "order" | "published"
> & { kind: CourseKind };

/**
 * Writes a whole course. One with the same slug is brought in line with it, and its lessons that keep their slug keep
 * their learners' progress. `also` is done together with it, or not at all.
 */
export async function saveCourse(
  { slug, product, instructor, ...details }: Details,
  /** `part` is the section that a module is a subsection of. */
  modules: { title: string; part?: string | null }[],
  lessons: LessonData[],
  also?: (tx: Prisma.TransactionClient, courseId: string) => Promise<void>,
) {
  const existing = await db.course.findUnique({
    where: { slug },
    select: { modules: { select: { lessons: { select: { id: true, slug: true } } } } },
  });
  const kept = new Map(
    existing?.modules.flatMap((m) => m.lessons).map((l) => [l.slug, l.id]) ?? [],
  );
  const removed = [...kept.keys()].filter((old) => !lessons.some((l) => l.slug === old));

  await db.$transaction(
    async (tx) => {
      const data = {
        ...details,
        product: { connect: { slug: product } },
        instructor: { connect: { slug: instructor } },
      };
      const course = await tx.course.upsert({
        where: { slug },
        create: { slug, ...data },
        update: data,
      });
      // New modules first, then move each lesson into its new place, then drop the old modules
      // with whatever is left in them. The old ones step aside because an order can't repeat.
      const old = await tx.module.findMany({ where: { courseId: course.id } });
      for (const { id, order } of old) {
        await tx.module.update({ where: { id }, data: { order: -1 - order } });
      }
      const moduleIds: string[] = [];
      for (const [i, { title, part }] of modules.entries()) {
        const { id } = await tx.module.create({
          data: { courseId: course.id, title, part: part ?? null, order: i + 1 },
        });
        moduleIds.push(id);
      }
      for (const lesson of lessons) {
        const place = { connect: { id: moduleIds[lesson.moduleOrder - 1] } };
        const sections = { create: lesson.sections };
        const id = kept.get(lesson.slug);
        if (id) {
          await tx.lessonSection.deleteMany({ where: { lessonId: id } });
          await tx.lesson.update({
            where: { id },
            data: { ...lesson.data, module: place, sections },
          });
        } else {
          await tx.lesson.create({
            data: { ...lesson.data, slug: lesson.slug, module: place, sections },
          });
        }
      }
      await tx.module.deleteMany({ where: { id: { in: old.map((m) => m.id) } } });
      await also?.(tx, course.id);
    },
    { timeout: 60_000 },
  );
  return { removed };
}
