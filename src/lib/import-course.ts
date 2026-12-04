import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { coursePackageSchema, instructorPackageSchema, type CoursePackage } from "./course-package";
import { db } from "./db";
import { saveRecording, saveScreenshot, saveVideo } from "./media";

type PackageStep = CoursePackage["modules"][number]["lessons"][number]["steps"][number];

/**
 * Adds a course from a folder with a course.json. With `replace`, a course with the same slug is
 * brought in line with the folder. Lessons that keep their slug keep their learners' progress.
 */
export async function importCourse(folder: string, { replace = false } = {}) {
  const parsed = coursePackageSchema.safeParse(
    JSON.parse(await readFile(path.join(folder, "course.json"), "utf8")),
  );
  if (!parsed.success) throw new Error(`${folder}:\n${z.prettifyError(parsed.error)}`);
  const { modules, product, instructor, slug, ...details } = parsed.data;

  const existing = await db.course.findUnique({
    where: { slug },
    select: { modules: { select: { lessons: { select: { id: true, slug: true } } } } },
  });
  if (existing && !replace) return null;

  const files = new Map<string, Promise<unknown>>();
  const once = <T>(file: string, save: (data: Buffer) => Promise<T>) => {
    const full = path.resolve(folder, file);
    if (!full.startsWith(path.resolve(folder) + path.sep)) {
      throw new Error(`${file} is outside the course's folder`);
    }
    if (!files.has(full)) {
      files.set(
        full,
        readFile(full)
          .then(save)
          .catch((error) => {
            throw new Error(`${file}: ${error.message}`);
          }),
      );
    }
    return files.get(full) as Promise<T>;
  };
  const toSection = async ({ image, audio, video, quiz, ...step }: PackageStep, i: number) => ({
    ...step,
    order: i + 1,
    ...(image && (await once(image, saveScreenshot))),
    ...(audio && { audio: await once(audio, saveRecording) }),
    ...(video && { video: await once(video, saveVideo) }),
    ...(quiz && {
      quiz: { ...quiz, audio: quiz.audio && (await once(quiz.audio, saveRecording)) },
    }),
  });
  const lessons: {
    slug: string;
    moduleOrder: number;
    data: {
      title: string;
      summary: string;
      role: string | null;
      passMark: number | null;
      order: number;
    };
    sections: Awaited<ReturnType<typeof toSection>>[];
  }[] = [];
  for (const [m, { lessons: list }] of modules.entries()) {
    for (const [l, { slug, title, summary, role, passMark, steps }] of list.entries()) {
      lessons.push({
        slug,
        moduleOrder: m + 1,
        data: { title, summary, role: role ?? null, passMark: passMark ?? null, order: l + 1 },
        sections: await Promise.all(steps.map(toSection)),
      });
    }
  }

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
      for (const [i, { title }] of modules.entries()) {
        const { id } = await tx.module.create({
          data: { courseId: course.id, title, order: i + 1 },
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
    },
    { timeout: 60_000 },
  );

  return {
    title: details.title,
    lessons: lessons.length,
    steps: lessons.reduce((n, l) => n + l.sections.length, 0),
    removed,
  };
}

/** Adds an instructor from a folder with an instructor.json, or updates the one with the same slug. */
export async function importInstructor(folder: string) {
  const parsed = instructorPackageSchema.safeParse(
    JSON.parse(await readFile(path.join(folder, "instructor.json"), "utf8")),
  );
  if (!parsed.success) throw new Error(`${folder}:\n${z.prettifyError(parsed.error)}`);
  const { slug, photo, ...details } = parsed.data;
  const file = photo && path.resolve(folder, photo);
  if (file && !file.startsWith(path.resolve(folder) + path.sep)) {
    throw new Error(`${photo} is outside the instructor's folder`);
  }
  const data = {
    ...details,
    ...(file && { photo: (await saveScreenshot(await readFile(file))).image }),
  };
  await db.instructor.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  return details.name;
}
