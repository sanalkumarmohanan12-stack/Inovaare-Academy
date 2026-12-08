import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { coursePackageSchema, instructorPackageSchema, type CoursePackage } from "./course-package";
import { db } from "./db";
import { saveCourse, type LessonData } from "./save-course";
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

  if (!replace && (await db.course.count({ where: { slug } }))) return null;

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
  const toSection = async (
    { image, audio, video, poster, quiz, ...step }: PackageStep,
    i: number,
  ) => ({
    ...step,
    order: i + 1,
    ...(image && (await once(image, saveScreenshot))),
    ...(audio && { audio: await once(audio, saveRecording) }),
    ...(video && { video: await once(video, saveVideo) }),
    ...(poster && { poster: (await once(poster, saveScreenshot)).image }),
    ...(quiz && {
      quiz: { ...quiz, audio: quiz.audio && (await once(quiz.audio, saveRecording)) },
    }),
  });
  const lessons: LessonData[] = [];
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

  const { removed } = await saveCourse({ slug, product, instructor, ...details }, modules, lessons);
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
