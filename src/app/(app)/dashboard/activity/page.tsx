import type { Metadata } from "next";
import { Calendar } from "@/components/dashboard/calendar";
import { DayBars } from "@/components/dashboard/day-bars";
import { DashboardHeader, minutesOf, Panel, StatTile } from "@/components/dashboard/header";
import { dayKey, getLearningDetail, topicsOf } from "@/lib/learning";
import { requireLearner } from "@/lib/session";

export const metadata: Metadata = { title: "Activity · My Learning Dashboard" };

const DAY = 86_400_000;
const short = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const long = (date: Date) =>
  date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export default async function ActivityPage() {
  const user = await requireLearner();
  const trainings = await getLearningDetail(user.id);
  const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
  const ago = (days: number) => new Date(today.getTime() - days * DAY);

  // Each finished topic, by day.
  const done = trainings.flatMap((t) =>
    topicsOf(t)
      .filter((topic) => topic.doneAt)
      .map((topic) => ({ training: t.id, day: dayKey(topic.doneAt!), minutes: topic.minutes })),
  );
  const byDay = new Map<string, number>();
  for (const d of done) byDay.set(d.day, (byDay.get(d.day) ?? 0) + 1);

  // The last 30 days, stacked by training.
  const days = Array.from({ length: 30 }, (_, i) => ago(29 - i));
  const series = trainings
    .map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      values: days.map((day) => {
        const key = dayKey(day);
        return done.filter((d) => d.training === t.id && d.day === key).length;
      }),
    }))
    .filter((s) => s.values.some((v) => v > 0));

  // Days in a row with learning, up to today, or up to yesterday if nothing is done today yet.
  let streak = 0;
  for (let i = byDay.has(dayKey(today)) ? 0 : 1; byDay.has(dayKey(ago(i))); i++) streak++;
  const week = done.filter((d) => d.day >= dayKey(ago(6)));
  const activeDays = days.filter((day) => byDay.has(dayKey(day))).length;

  // Twelve weeks, Monday first, up to this week.
  const monday = ago((today.getUTCDay() + 6) % 7);
  const weeks = Array.from({ length: 12 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = new Date(monday.getTime() - (11 - w) * 7 * DAY + d * DAY);
      const key = dayKey(date);
      return { key, label: long(date), count: byDay.get(key) ?? 0, future: date > today };
    }),
  );

  return (
    <>
      <DashboardHeader current="/dashboard/activity" intro="When you learn, and how much." />
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Topics this week"
          value={String(week.length)}
          note="In the last 7 days"
          accent="#257de0"
        />
        <StatTile
          label="Learning streak"
          value={`${streak} day${streak === 1 ? "" : "s"}`}
          note={streak ? "In a row. Keep it going!" : "Finish a topic to start one"}
          accent="#f47230"
        />
        <StatTile
          label="Time this week"
          value={minutesOf(week.reduce((n, d) => n + d.minutes, 0))}
          note="About, from topic lengths"
          accent="#00b894"
        />
        <StatTile
          label="Active days"
          value={`${activeDays} of 30`}
          note="Days with learning this month"
          accent="#6a4ce2"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel title="Topics finished each day" note="The last 30 days, by training">
          {series.length ? (
            <DayBars days={days.map(short)} series={series} unit="topic" />
          ) : (
            <p className="text-muted">No topics finished in the last 30 days yet.</p>
          )}
        </Panel>
        <Panel title="Your learning calendar" note="The last 12 weeks">
          <Calendar weeks={weeks} />
        </Panel>
      </div>
    </>
  );
}
