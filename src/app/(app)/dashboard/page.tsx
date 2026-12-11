import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/header";
import { SubjectIcon } from "@/components/subject-icon";
import { dateOf, percentOf } from "@/lib/certificates";
import { listLearning, STATUSES, summaryOf, type Learning, type Status } from "@/lib/learning";
import { requireLearner } from "@/lib/session";
import { leadsTeam, needsTeamDetails, teamOverview } from "@/lib/teams";

export const metadata: Metadata = { title: "Dashboard" };

const SECTIONS = { COMPLIANCE: "Compliance", PRODUCT: "Product" } as const;

/** The colors of each status. */
const LOOK: Record<Status, { chip: string; bar: string; dot: string }> = {
  completed: { chip: "bg-[#e0f4e8] text-[#17613a]", bar: "bg-[#2c8a59]", dot: "bg-[#2c8a59]" },
  progress: { chip: "bg-brand-soft text-accent", bar: "bg-brand", dot: "bg-brand" },
  new: { chip: "bg-line/70 text-ink", bar: "bg-line", dot: "bg-field" },
};

const isStatus = (value: unknown): value is Status =>
  typeof value === "string" && value in STATUSES;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const user = await requireLearner();
  if (await needsTeamDetails(user)) redirect("/setup");
  const [trainings, { status: asked }, team] = await Promise.all([
    listLearning(user.id),
    searchParams,
    leadsTeam(user.id).then((yes) => (yes ? teamOverview(user.id) : null)),
  ]);
  const filter = isStatus(asked) ? asked : null;
  const summary = summaryOf(trainings);
  const shown = filter ? trainings.filter((t) => t.status === filter) : trainings;

  return (
    <>
      <DashboardHeader
        current="/dashboard"
        intro="Your progress in every training of the Library."
      />

      <section aria-label="Summary" className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_2fr]">
        <Average average={summary.average} overall={summary.overall} started={summary.started} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(Object.keys(STATUSES) as Status[]).map((status) => (
            <Count
              key={status}
              href={filter === status ? "/dashboard" : `/dashboard?status=${status}`}
              current={filter === status}
              label={STATUSES[status]}
              value={summary.counts[status]}
              of={trainings.length}
              dot={LOOK[status].dot}
            />
          ))}
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm font-semibold text-muted">Certificates</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{summary.certificates}</p>
            <p className="mt-1 text-sm text-muted">Earned by passing</p>
          </div>
        </div>
      </section>

      {team && <TeamSummary people={team} />}

      <section aria-labelledby="trainings" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="trainings" className="text-xl font-bold">
            {filter ? `${STATUSES[filter]} (${shown.length})` : `All trainings (${shown.length})`}
          </h2>
          <nav aria-label="Show by status" className="flex flex-wrap gap-2">
            <Filter href="/dashboard" current={!filter} label="All" />
            {(Object.keys(STATUSES) as Status[]).map((status) => (
              <Filter
                key={status}
                href={`/dashboard?status=${status}`}
                current={filter === status}
                label={STATUSES[status]}
              />
            ))}
          </nav>
        </div>

        {shown.length === 0 ? (
          <div className="mt-4 rounded-xl border border-line bg-surface p-6">
            <p className="text-muted">
              {trainings.length === 0
                ? "There are no trainings in the Library yet."
                : `You have no trainings that are ${STATUSES[filter!].toLowerCase()}.`}
            </p>
            <Link href="/welcome" className="btn mt-4">
              Go to the Library
            </Link>
          </div>
        ) : (
          <ul className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
            {shown.map((training) => (
              <Row key={training.id} training={training} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** The average completion, as a ring. */
function Average({
  average,
  overall,
  started,
}: {
  average: number | null;
  overall: number | null;
  started: number;
}) {
  const r = 42;
  const length = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-5 rounded-xl border border-line bg-surface p-5">
      <svg viewBox="0 0 100 100" className="size-28 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-line" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-brand"
          strokeDasharray={`${(length * (average ?? 0)) / 100} ${length}`}
        />
      </svg>
      <div>
        <p className="text-sm font-semibold text-muted">Average completion</p>
        <p className="text-4xl font-bold tabular-nums">{average === null ? "–" : `${average}%`}</p>
        <p className="mt-1 text-sm text-muted">
          {started === 0
            ? "Start a training to see it here."
            : `Across the ${started === 1 ? "training" : `${started} trainings`} you started.`}
          {overall !== null &&
            started > 0 &&
            overall !== average &&
            ` ${overall}% of the whole Library.`}
        </p>
      </div>
    </div>
  );
}

/** How many trainings have a status. It shows only those, or all of them again. */
function Count(props: {
  href: string;
  current: boolean;
  label: string;
  value: number;
  of: number;
  dot: string;
}) {
  return (
    <Link
      href={props.href}
      aria-current={props.current || undefined}
      className={`rounded-xl border bg-surface p-4 hover:border-brand ${
        props.current ? "border-brand ring-2 ring-brand/25" : "border-line"
      }`}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-muted">
        <span aria-hidden="true" className={`size-2.5 rounded-full ${props.dot}`} />
        {props.label}
      </p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{props.value}</p>
      {props.of > 0 && (
        <p className="mt-1 text-sm text-muted tabular-nums">
          {Math.round((props.value / props.of) * 100)}% of trainings
        </p>
      )}
    </Link>
  );
}

function Filter({ href, current, label }: { href: string; current: boolean; label: string }) {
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
      {label}
    </Link>
  );
}

function Row({ training: t }: { training: Learning }) {
  const look = LOOK[t.status];
  return (
    <li className="flex flex-col gap-4 border-b border-line p-4 last:border-b-0 sm:flex-row sm:items-center sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-accent">
          <SubjectIcon slug={t.slug} icon={t.icon} className="size-6" />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold">
            <Link href={`/products/${t.slug}`} className="hover:text-accent">
              {t.name}
            </Link>
          </h3>
          <p className="text-sm text-muted">
            {SECTIONS[t.section]} ·{" "}
            {t.lastActive ? `Last active ${dateOf(t.lastActive)}` : "Not opened yet"}
          </p>
        </div>
      </div>

      <div className="w-full sm:w-56">
        <div className="flex items-center justify-between text-sm">
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${look.chip}`}>
            {STATUSES[t.status]}
          </span>
          <span className="font-semibold tabular-nums">{t.percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={`Completion of ${t.name}`}
          aria-valuenow={t.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-2 overflow-hidden rounded-full bg-line"
        >
          <div className={`h-full rounded-full ${look.bar}`} style={{ width: `${t.percent}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted tabular-nums">
          {t.done} of {t.total} topics
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 sm:w-52 sm:justify-end">
        {t.certificate ? (
          <Link
            href={`/certificates/${t.certificate.id}`}
            className="btn-quiet"
            title={`Passed with ${percentOf(t.certificate)}%`}
          >
            Certificate
          </Link>
        ) : (
          t.status === "completed" &&
          t.assessed && <span className="self-center text-sm text-muted">No certificate yet</span>
        )}
        {t.next ? (
          <Link href={`/products/${t.slug}/${t.next}`} className="btn">
            {t.done ? "Continue" : "Start"}
          </Link>
        ) : (
          !t.certificate && (
            <Link href={`/products/${t.slug}`} className="btn-quiet">
              Review
            </Link>
          )
        )}
      </div>
    </li>
  );
}

/** For a manager: how their team is doing with its assigned trainings, and the way to the team dashboard. */
function TeamSummary({ people }: { people: Awaited<ReturnType<typeof teamOverview>> }) {
  const pending = people.reduce((n, p) => n + p.pending, 0);
  const late = people.filter((p) => p.overdue > 0);
  return (
    <section
      aria-label="Your team"
      className={`mt-6 flex flex-col gap-3 rounded-xl border p-5 sm:flex-row sm:items-center ${
        late.length ? "border-[#f1c4c6] bg-[#fff6f6]" : "border-line bg-surface"
      }`}
    >
      <div className="flex-1">
        <h2 className="text-lg font-bold">Your team</h2>
        <p className="text-muted">
          {people.length === 0
            ? "No one has chosen you as their manager yet."
            : pending === 0
              ? `All ${people.length} people below you are up to date with their assigned trainings.`
              : `${pending} assigned ${pending === 1 ? "training is" : "trainings are"} pending across ${people.length} people.`}
          {late.length > 0 && (
            <strong className="text-[#a3242a]">
              {" "}
              {late.length} {late.length === 1 ? "person is" : "people are"} overdue:{" "}
              {late
                .slice(0, 3)
                .map((p) => p.name.split(" ")[0])
                .join(", ")}
              {late.length > 3 ? ` and ${late.length - 3} more` : ""}.
            </strong>
          )}
        </p>
      </div>
      <Link href="/dashboard/team" className="btn shrink-0">
        Open team dashboard
      </Link>
    </section>
  );
}
