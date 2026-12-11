import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardHeader, Panel, StatTile } from "@/components/dashboard/header";
import { Avatar } from "@/components/profile/avatar";
import { requireLearner } from "@/lib/session";
import { leadsTeam, teamOverview } from "@/lib/teams";

export const metadata: Metadata = { title: "My team · Dashboard" };

type Person = Awaited<ReturnType<typeof teamOverview>>[number];
type Assigned = Person["trainings"][number];

const SHOW = {
  pending: "Pending",
  overdue: "Overdue",
  done: "Completed",
  all: "Everyone",
} as const;
type Show = keyof typeof SHOW;
const isShow = (value: unknown): value is Show => typeof value === "string" && value in SHOW;

/** Status colors, always shown with their words. */
const TONE = {
  done: { chip: "bg-[#e6f6ec] text-[#1d6b3a]", bar: "bg-[#2c8a59]" },
  due: { chip: "bg-brand-soft text-accent", bar: "bg-brand" },
  overdue: { chip: "bg-[#fdeaea] text-[#a3242a]", bar: "bg-[#c8333a]" },
} as const;

const day = (date: Date) =>
  date.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

const whenOf = (t: Assigned) =>
  t.status === "done"
    ? "Completed"
    : t.status === "overdue"
      ? `${-t.days} ${t.days === -1 ? "day" : "days"} overdue`
      : t.days === 0
        ? "Due today"
        : `Due ${day(t.dueAt)} · ${t.days} ${t.days === 1 ? "day" : "days"} left`;

/**
 * A manager's dashboard of their team's assigned trainings: who still has to finish what, and who is late. It covers
 * everyone below them, or only the people who report to them directly.
 */
export default async function TeamDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string | string[]; scope?: string | string[] }>;
}) {
  const user = await requireLearner();
  if (!(await leadsTeam(user.id))) notFound();
  const [everyone, asked] = await Promise.all([teamOverview(user.id), searchParams]);
  const show: Show = isShow(asked.show) ? asked.show : "pending";
  const direct = asked.scope === "direct";
  const people = direct ? everyone.filter((p) => p.level === 1) : everyone;

  const assigned = people.flatMap((p) => p.trainings.map((t) => ({ person: p, t })));
  const done = assigned.filter((a) => a.t.status === "done").length;
  const overdue = assigned.filter((a) => a.t.status === "overdue");
  const pending = assigned.length - done;
  const dueSoon = assigned.filter((a) => a.t.status === "due" && a.t.days <= 7).length;
  const link = (next: { show?: Show; direct?: boolean }) => {
    const query = new URLSearchParams();
    const s = next.show ?? show;
    if (s !== "pending") query.set("show", s);
    if (next.direct ?? direct) query.set("scope", "direct");
    const text = query.toString();
    return `/dashboard/team${text ? `?${text}` : ""}`;
  };

  // The people the chosen view lists, the ones most behind first.
  const listed = people
    .filter((p) =>
      show === "all"
        ? true
        : show === "done"
          ? p.trainings.length > 0 && p.pending === 0
          : show === "overdue"
            ? p.overdue > 0
            : p.pending > 0,
    )
    .sort((a, b) => b.overdue - a.overdue || b.pending - a.pending || a.name.localeCompare(b.name));

  // Each assigned training: how many of the team have completed it, still have it to do, or are late.
  const byTraining = [...new Set(assigned.map((a) => a.t.productId))]
    .map((id) => {
      const rows = assigned.filter((a) => a.t.productId === id);
      return {
        id,
        name: rows[0].t.name,
        total: rows.length,
        done: rows.filter((r) => r.t.status === "done").length,
        due: rows.filter((r) => r.t.status === "due").length,
        overdue: rows.filter((r) => r.t.status === "overdue").length,
      };
    })
    .sort((a, b) => b.overdue - a.overdue || b.due - a.due || a.name.localeCompare(b.name));

  return (
    <>
      <DashboardHeader
        current="/dashboard/team"
        intro="Your team's assigned trainings: who still has to complete what, and who is late."
      />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-muted">Show</span>
        <Choice href={link({ direct: false })} current={!direct}>
          Everyone below you ({everyone.length})
        </Choice>
        <Choice href={link({ direct: true })} current={direct}>
          Reports to you directly ({everyone.filter((p) => p.level === 1).length})
        </Choice>
      </div>

      {everyone.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-line bg-surface p-10 text-center text-muted">
          No one has chosen you as their manager yet. When they do, their trainings appear here.
        </p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Pending trainings"
              value={String(pending)}
              note={`${people.filter((p) => p.pending > 0).length} people still to finish`}
              accent="#257de0"
            />
            <StatTile
              label="Overdue"
              value={String(overdue.length)}
              note={`${people.filter((p) => p.overdue > 0).length} people late`}
              accent="#c8333a"
            />
            <StatTile label="Due in the next 7 days" value={String(dueSoon)} accent="#f2a600" />
            <StatTile
              label="Completed"
              value={assigned.length ? `${Math.round((done / assigned.length) * 100)}%` : "–"}
              note={`${done} of ${assigned.length} assigned`}
              accent="#2c8a59"
            />
          </div>

          {overdue.length > 0 && (
            <section
              aria-labelledby="late"
              className="mt-6 rounded-xl border border-[#f1c4c6] bg-[#fff6f6] p-5"
            >
              <h2 id="late" className="flex items-center gap-2 text-lg font-bold text-[#8f1f25]">
                <span aria-hidden="true">⚠</span> Overdue now ({overdue.length})
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {overdue
                  .sort((a, b) => a.t.days - b.t.days)
                  .map(({ person, t }) => (
                    <li
                      key={`${person.id}:${t.productId}`}
                      className="flex items-center gap-3 rounded-lg bg-surface p-3"
                    >
                      <Avatar name={person.name} image={null} className="size-9 text-xs" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{person.name}</p>
                        <p className="truncate text-sm text-muted">
                          {t.name} · {t.percent}% done
                        </p>
                        <p className="text-sm font-semibold text-[#a3242a]">{whenOf(t)}</p>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section aria-labelledby="people" className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="people" className="text-xl font-bold">
                  {SHOW[show]} ({listed.length})
                </h2>
                <nav aria-label="Show people by status" className="flex flex-wrap gap-2">
                  {(Object.keys(SHOW) as Show[]).map((s) => (
                    <Choice key={s} href={link({ show: s })} current={show === s}>
                      {SHOW[s]}
                    </Choice>
                  ))}
                </nav>
              </div>
              {listed.length === 0 ? (
                <p className="mt-4 rounded-xl border border-line bg-surface p-6 text-muted">
                  {show === "overdue"
                    ? "No one is late. 🎉"
                    : show === "pending"
                      ? "Everyone has completed their assigned trainings."
                      : "No one here yet."}
                </p>
              ) : (
                <ul className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
                  {listed.map((p) => (
                    <PersonRow key={p.id} person={p} show={show} />
                  ))}
                </ul>
              )}
            </section>

            <Panel title="By training" note="How far your team is with each assigned training.">
              {byTraining.length === 0 ? (
                <p className="text-sm text-muted">
                  No trainings are assigned to your team yet. The Elevate team assigns them with a
                  due date.
                </p>
              ) : (
                <ul className="grid gap-5">
                  {byTraining.map((t) => (
                    <li key={t.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold">{t.name}</p>
                        <p className="text-sm text-muted tabular-nums">
                          {t.done} of {t.total} completed
                        </p>
                      </div>
                      <div
                        className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-line"
                        role="img"
                        aria-label={`${t.name}: ${t.done} completed, ${t.due} pending, ${t.overdue} overdue`}
                      >
                        {(["done", "due", "overdue"] as const).map(
                          (k) =>
                            t[k] > 0 && (
                              <span
                                key={k}
                                className={TONE[k].bar}
                                style={{ width: `${(t[k] / t.total) * 100}%` }}
                              />
                            ),
                        )}
                      </div>
                      <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted">
                        <Key tone="done">{t.done} completed</Key>
                        <Key tone="due">{t.due} pending</Key>
                        {t.overdue > 0 && <Key tone="overdue">{t.overdue} overdue</Key>}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}

function PersonRow({ person: p, show }: { person: Person; show: Show }) {
  const trainings = p.trainings
    .filter((t) =>
      show === "done"
        ? t.status === "done"
        : show === "all"
          ? true
          : show === "overdue"
            ? t.status === "overdue"
            : t.status !== "done",
    )
    .sort((a, b) => a.days - b.days);
  return (
    <li className="flex flex-col gap-3 border-b border-line p-4 last:border-b-0 sm:flex-row sm:px-5">
      <div className="flex min-w-0 items-start gap-3 sm:w-64 sm:shrink-0">
        <Avatar name={p.name} image={null} className="size-10 text-sm" />
        <div className="min-w-0">
          <p className="font-semibold">
            {p.name}
            {p.isManager && (
              <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-accent">
                Manager
              </span>
            )}
          </p>
          <p className="truncate text-sm text-muted">
            {[p.designation, p.department?.name].filter(Boolean).join(" · ") || p.email}
          </p>
          {p.level > 1 && p.manager && (
            <p className="text-xs text-muted">Reports to {p.manager.name}</p>
          )}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        {trainings.length === 0 ? (
          <p className="text-sm text-muted">
            {p.trainings.length === 0 ? "No trainings assigned" : "Nothing in this view"}
          </p>
        ) : (
          <ul className="grid gap-2.5">
            {trainings.map((t) => (
              <li key={t.productId}>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{t.name}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[t.status].chip}`}
                  >
                    {whenOf(t)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div
                    role="progressbar"
                    aria-label={`${p.name}: ${t.name}`}
                    aria-valuenow={t.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className={`h-full rounded-full ${TONE[t.status].bar}`}
                      style={{ width: `${t.percent}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-xs text-muted tabular-nums">
                    {t.percent}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Choice({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current || undefined}
      className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${
        current
          ? "border-brand bg-brand text-white"
          : "border-line bg-surface text-ink hover:border-brand"
      }`}
    >
      {children}
    </Link>
  );
}

function Key({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`size-2 rounded-full ${TONE[tone].bar}`} />
      {children}
    </span>
  );
}
