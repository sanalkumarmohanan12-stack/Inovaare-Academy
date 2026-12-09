import Link from "next/link";

const TABS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/activity", label: "Activity" },
  { href: "/dashboard/sections", label: "Sections" },
  { href: "/dashboard/time", label: "Learning time" },
] as const;

export type Tab = (typeof TABS)[number]["href"];

/** The title of My Learning Dashboard, and its dashboards as tabs. */
export function DashboardHeader({ current, intro }: { current: Tab; intro: string }) {
  return (
    <>
      <h1 className="text-3xl font-bold">My Learning Dashboard</h1>
      <p className="mt-1 text-muted">{intro}</p>
      <nav aria-label="Dashboards" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === current ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-[3px] px-4 py-2.5 font-semibold ${
              tab.href === current
                ? "border-brand text-accent"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** A number with a name, for the top of a dashboard. */
export function StatTile({
  label,
  value,
  note,
  accent,
}: {
  label: string;
  value: string;
  note?: string;
  /** A colored band on the left. */
  accent: string;
}) {
  return (
    <div
      className="rounded-xl border border-line bg-surface p-4 pl-5"
      style={{ boxShadow: `inset 4px 0 0 ${accent}` }}
    >
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
    </div>
  );
}

/** A white panel with a title, for one chart. */
export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {note && <p className="text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export const minutesOf = (minutes: number) =>
  minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
