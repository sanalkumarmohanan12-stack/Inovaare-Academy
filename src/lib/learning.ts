import "server-only";
import { getAudience, productsFor } from "./audience";
import { seriesColor } from "./chart-colors";
import { stepMs } from "./courses";
import { db } from "./db";
import { ASSESSMENT } from "./studio/draft";

// What a learner has done in each training of the library, for My Learning Dashboard.

export const STATUSES = {
  completed: "Completed",
  progress: "In progress",
  new: "Not started",
} as const;
export type Status = keyof typeof STATUSES;

const byOrder = { order: "asc" } as const;

/** Every training in the library that has something to learn, with the user's progress in it. */
export async function listLearning(userId: string) {
  const [products, certificates] = await Promise.all([
    db.product.findMany({
      where: { ...productsFor(await getAudience()), courses: { some: { published: true } } },
      orderBy: [{ section: "asc" }, byOrder],
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        section: true,
        courses: {
          where: { published: true },
          orderBy: [{ kind: "asc" }, byOrder],
          select: {
            kind: true,
            modules: {
              orderBy: byOrder,
              select: {
                lessons: {
                  orderBy: byOrder,
                  select: {
                    id: true,
                    progress: { where: { userId }, select: { completedAt: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.certificate.findMany({
      where: { userId },
      select: { id: true, productId: true, correct: true, total: true, issuedAt: true },
    }),
  ]);

  return products
    .map(({ courses, ...product }) => {
      const lessons = courses.flatMap((c) => c.modules).flatMap((m) => m.lessons);
      const done = lessons.filter((l) => l.progress.length > 0);
      const total = lessons.length;
      const percent = total ? Math.round((done.length / total) * 100) : 0;
      const status: Status =
        done.length === 0 ? "new" : done.length === total ? "completed" : "progress";
      const dates = done.map((l) => l.progress[0].completedAt.getTime());
      return {
        ...product,
        total,
        done: done.length,
        percent,
        status,
        /** When the user last finished a topic in it. */
        lastActive: dates.length ? new Date(Math.max(...dates)) : null,
        next: lessons.find((l) => l.progress.length === 0)?.id ?? null,
        assessed: courses.some((c) => c.kind === "ASSESSMENT"),
        certificate: certificates.find((c) => c.productId === product.id) ?? null,
      };
    })
    .filter((t) => t.total > 0);
}

export type Learning = Awaited<ReturnType<typeof listLearning>>[number];

/** The average completion of the trainings someone has started, and how many have each status. */
export function summaryOf(trainings: Learning[]) {
  const started = trainings.filter((t) => t.status !== "new");
  const count = (status: Status) => trainings.filter((t) => t.status === status).length;
  return {
    started: started.length,
    average: started.length
      ? Math.round(started.reduce((sum, t) => sum + t.percent, 0) / started.length)
      : null,
    /** Every training in the library, started or not. */
    overall: trainings.length
      ? Math.round(trainings.reduce((sum, t) => sum + t.percent, 0) / trainings.length)
      : null,
    counts: { completed: count("completed"), progress: count("progress"), new: count("new") },
    certificates: trainings.filter((t) => t.certificate).length,
  };
}

// ---------- The detail behind the charts ----------

export type Topic = { id: string; title: string; minutes: number; doneAt: Date | null };
export type TrainingDetail = {
  id: string;
  slug: string;
  name: string;
  section: "COMPLIANCE" | "PRODUCT";
  color: string;
  /** The parts learners see in its topics list: each part of the introduction, each walkthrough, the assessment. */
  parts: { title: string; topics: Topic[] }[];
};

/** Every topic of every training in the library, with how long it takes and when the user finished it. */
export async function getLearningDetail(userId: string): Promise<TrainingDetail[]> {
  const products = await db.product.findMany({
    where: { ...productsFor(await getAudience()), courses: { some: { published: true } } },
    orderBy: [{ section: "asc" }, byOrder],
    select: {
      id: true,
      slug: true,
      name: true,
      section: true,
      courses: {
        where: { published: true },
        orderBy: [{ kind: "asc" }, byOrder],
        select: {
          kind: true,
          title: true,
          modules: {
            orderBy: byOrder,
            select: {
              title: true,
              lessons: {
                orderBy: byOrder,
                select: {
                  id: true,
                  title: true,
                  sections: { select: { kind: true, audioMs: true, narration: true } },
                  progress: { where: { userId }, select: { completedAt: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return products
    .map(({ courses, ...product }) => {
      const parts: TrainingDetail["parts"] = [];
      for (const course of courses) {
        const topicsOf = (lessons: (typeof course.modules)[number]["lessons"]) =>
          lessons.map((l) => ({
            id: l.id,
            title: l.title,
            minutes: Math.max(
              1,
              Math.round(l.sections.reduce((n, s) => n + stepMs(s), 0) / 60_000),
            ),
            doneAt: l.progress[0]?.completedAt ?? null,
          }));
        if (course.kind === "INTRODUCTION") {
          for (const m of course.modules)
            parts.push({ title: m.title, topics: topicsOf(m.lessons) });
        } else {
          parts.push({
            title: course.kind === "ASSESSMENT" ? ASSESSMENT : course.title,
            topics: topicsOf(course.modules.flatMap((m) => m.lessons)),
          });
        }
      }
      return { ...product, parts: parts.filter((p) => p.topics.length > 0) };
    })
    .filter((t) => t.parts.length > 0)
    .map((t, place) => ({ ...t, color: seriesColor(place) }));
}

export const topicsOf = (t: TrainingDetail) => t.parts.flatMap((p) => p.topics);

/** A day as "2026-12-07", in UTC, so that the same topics fall on the same day on every chart. */
export const dayKey = (date: Date) => date.toISOString().slice(0, 10);
