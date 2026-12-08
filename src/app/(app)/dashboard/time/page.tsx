import type { Metadata } from "next";
import { DashboardHeader, minutesOf, Panel, StatTile } from "@/components/dashboard/header";
import { getLearningDetail, topicsOf } from "@/lib/learning";
import { requireLearner } from "@/lib/session";

export const metadata: Metadata = { title: "Learning time · My Learning Dashboard" };

const SECTIONS = { COMPLIANCE: "Compliance", PRODUCT: "Product" } as const;
const sum = (topics: { minutes: number }[]) => topics.reduce((n, t) => n + t.minutes, 0);

export default async function TimePage() {
  const user = await requireLearner();
  const trainings = (await getLearningDetail(user.id)).map((t) => {
    const topics = topicsOf(t);
    return {
      ...t,
      learned: sum(topics.filter((topic) => topic.doneAt)),
      total: sum(topics),
    };
  });
  const learned = trainings.reduce((n, t) => n + t.learned, 0);
  const total = trainings.reduce((n, t) => n + t.total, 0);
  const longest = Math.max(...trainings.map((t) => t.total), 1);
  const spent = trainings.filter((t) => t.learned > 0);
  const bySection = (Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).map((s) => ({
    name: SECTIONS[s],
    minutes: trainings.filter((t) => t.section === s).reduce((n, t) => n + t.learned, 0),
  }));

  return (
    <>
      <DashboardHeader
        current="/dashboard/time"
        intro="About how long you have learned, from the length of each topic you finished."
      />
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Time learned" value={minutesOf(learned)} accent="#00b894" />
        <StatTile label="Still to go" value={minutesOf(total - learned)} accent="#f2a600" />
        {bySection.map((s, i) => (
          <StatTile
            key={s.name}
            label={`${s.name} trainings`}
            value={minutesOf(s.minutes)}
            note="Learned"
            accent={i ? "#ee7fac" : "#6a4ce2"}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel title="Learned and still to go" note="Each training, to scale">
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-5 rounded-sm bg-ink/70" />
              Learned
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-5 rounded-sm bg-ink/15" />
              Still to go
            </span>
          </div>
          <ul className="space-y-5">
            {trainings.map((t) => (
              <li key={t.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-semibold">{t.name}</span>
                  <span className="text-muted tabular-nums">
                    {minutesOf(t.learned)} of {minutesOf(t.total)}
                  </span>
                </div>
                <div
                  className="mt-1.5 flex h-5 gap-0.5"
                  style={{ width: `${Math.max(8, (t.total / longest) * 100)}%` }}
                  role="img"
                  aria-label={`${t.name}: ${minutesOf(t.learned)} learned, ${minutesOf(t.total - t.learned)} to go`}
                >
                  {t.learned > 0 && (
                    <span
                      className="h-full rounded-l-[4px]"
                      style={{
                        width: `${(t.learned / t.total) * 100}%`,
                        background: t.color,
                        borderRadius: t.learned === t.total ? 4 : undefined,
                      }}
                    />
                  )}
                  {t.learned < t.total && (
                    <span
                      className="h-full flex-1 rounded-r-[4px]"
                      style={{
                        background: `${t.color}33`,
                        borderRadius: t.learned === 0 ? 4 : undefined,
                      }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Where your time went" note="Your learned time, by training">
          {spent.length === 0 ? (
            <p className="text-muted">Finish a topic, and your time shows here.</p>
          ) : (
            <>
              <div className="flex h-10 gap-0.5 overflow-hidden rounded-[6px]" aria-hidden="true">
                {spent.map((t) => (
                  <span
                    key={t.id}
                    className="h-full"
                    style={{ width: `${(t.learned / learned) * 100}%`, background: t.color }}
                  />
                ))}
              </div>
              <ul className="mt-4 divide-y divide-line">
                {spent.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span
                      aria-hidden="true"
                      className="size-3 shrink-0 rounded-sm"
                      style={{ background: t.color }}
                    />
                    <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                    <span className="text-muted tabular-nums">{minutesOf(t.learned)}</span>
                    <span className="w-12 text-right font-bold tabular-nums">
                      {Math.round((t.learned / learned) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
