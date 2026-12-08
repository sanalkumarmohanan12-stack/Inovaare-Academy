import type { Metadata } from "next";
import Link from "next/link";
import { DashboardHeader, minutesOf, StatTile } from "@/components/dashboard/header";
import { getLearningDetail, topicsOf, type TrainingDetail } from "@/lib/learning";
import { requireLearner } from "@/lib/session";

export const metadata: Metadata = { title: "Sections · My Learning Dashboard" };

const SECTIONS = { COMPLIANCE: "Compliance", PRODUCT: "Product" } as const;

export default async function SectionsPage() {
  const user = await requireLearner();
  const trainings = await getLearningDetail(user.id);
  const parts = trainings.flatMap((t) => t.parts);
  const finished = parts.filter((p) => p.topics.every((topic) => topic.doneAt)).length;
  const started = parts.filter(
    (p) => p.topics.some((topic) => topic.doneAt) && !p.topics.every((topic) => topic.doneAt),
  ).length;
  const left = trainings.flatMap(topicsOf).filter((topic) => !topic.doneAt);

  return (
    <>
      <DashboardHeader
        current="/dashboard/sections"
        intro="Each training, section by section. Every block is one topic."
      />
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Sections finished"
          value={`${finished} of ${parts.length}`}
          accent="#008a17"
        />
        <StatTile label="Sections in progress" value={String(started)} accent="#257de0" />
        <StatTile label="Topics left" value={String(left.length)} accent="#f2a600" />
        <StatTile
          label="Time left"
          value={minutesOf(left.reduce((n, topic) => n + topic.minutes, 0))}
          note="About, from topic lengths"
          accent="#ec4647"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {trainings.map((t) => (
          <TrainingCard key={t.id} training={t} />
        ))}
      </div>
    </>
  );
}

function TrainingCard({ training: t }: { training: TrainingDetail }) {
  const topics = topicsOf(t);
  const done = topics.filter((topic) => topic.doneAt).length;
  const percent = Math.round((done / topics.length) * 100);
  const next = topics.find((topic) => !topic.doneAt);
  return (
    <section
      aria-labelledby={`t-${t.id}`}
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4"
        style={{ background: `linear-gradient(90deg, ${t.color}22, transparent 70%)` }}
      >
        <span
          aria-hidden="true"
          className="size-4 shrink-0 rounded-full"
          style={{ background: t.color }}
        />
        <div className="min-w-0 flex-1">
          <h2 id={`t-${t.id}`} className="text-lg font-bold">
            {t.name}
          </h2>
          <p className="text-sm text-muted">
            {SECTIONS[t.section]} · {done} of {topics.length} topics
          </p>
        </div>
        <p className="text-3xl font-bold tabular-nums">{percent}%</p>
      </div>

      <ol className="space-y-3 px-5 py-4">
        {t.parts.map((part) => {
          const n = part.topics.filter((topic) => topic.doneAt).length;
          const all = n === part.topics.length;
          return (
            <li
              key={part.title}
              className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3"
            >
              <span className={`truncate text-sm ${all ? "font-semibold" : ""}`} title={part.title}>
                {part.title}
              </span>
              {/* One block per topic, filled when it is done. */}
              <span className="flex h-3.5 gap-0.5" aria-hidden="true">
                {part.topics.map((topic) => (
                  <span
                    key={topic.id}
                    title={`${topic.title}${topic.doneAt ? " · done" : ""}`}
                    className="h-full flex-1 first:rounded-l-full last:rounded-r-full"
                    style={{ background: topic.doneAt ? t.color : "#e6ebf3" }}
                  />
                ))}
              </span>
              <span className="flex w-16 items-center justify-end gap-1 text-sm tabular-nums">
                {all && (
                  <svg viewBox="0 0 16 16" className="size-4 text-[#17613a]" aria-hidden="true">
                    <path
                      d="M3 8.500l3 3L13 4.500"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                <span className={all ? "font-semibold text-[#17613a]" : "text-muted"}>
                  {n}/{part.topics.length}
                </span>
                <span className="sr-only">
                  {all ? `${part.title} finished` : `topics of ${part.title} done`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
        <p className="min-w-0 text-sm text-muted">
          {next ? (
            <>
              Next: <span className="font-semibold text-ink">{next.title}</span>
            </>
          ) : (
            "You finished every topic."
          )}
        </p>
        <Link
          href={next ? `/products/${t.slug}/${next.id}` : `/products/${t.slug}`}
          className={next ? "btn" : "btn-quiet"}
        >
          {next ? (done ? "Continue" : "Start") : "Review"}
        </Link>
      </div>
    </section>
  );
}
