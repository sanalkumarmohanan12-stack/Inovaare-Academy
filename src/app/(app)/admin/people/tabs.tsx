import Link from "next/link";
import { Glyph } from "@/components/admin/ui";
import styles from "../tiles.module.css";

const TABS = [
  {
    href: "/admin/people",
    label: "Customers",
    note: "Train their staff, with assessments and certificates",
    glyph: "person",
  },
  {
    href: "/admin/people/prospects",
    label: "Prospects",
    note: "Show them the product tour",
    glyph: "eye",
  },
] as const;

/** The title of the invitations page, and its two audiences as tabs. */
export function PeopleHeader({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <>
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent"
      >
        <Glyph name="back" className="size-4.5" />
        All trainings
      </Link>
      <h1 className="text-2xl font-bold">Invite Customers &amp; Prospects</h1>
      <p className="mt-1 text-muted">Choose who you are inviting.</p>
      <nav aria-label="Who to invite" className="mt-5 grid gap-3 sm:grid-cols-2">
        {TABS.map((tab) => {
          const active = tab.href === current;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors ${
                active
                  ? "border-brand bg-surface shadow-[0_0_0_1px_var(--color-brand)]"
                  : "border-line bg-surface/60 hover:border-brand/50 hover:bg-surface"
              }`}
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-xl ${
                  active ? "bg-brand text-white" : "bg-brand-soft text-accent"
                }`}
              >
                <Glyph name={tab.glyph} className="size-5" />
              </span>
              <span className="min-w-0">
                <span className={`block text-lg font-bold ${active ? "text-accent" : ""}`}>
                  {tab.label}
                </span>
                <span className="block text-sm text-muted">{tab.note}</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** The whole width of the screen, like the Studio. */
export function PeoplePage({ children }: { children: React.ReactNode }) {
  return <div className="w-full px-4 pt-2 pb-6 sm:px-8 xl:px-10">{children}</div>;
}

/** A pane of the Studio's dark blue glass. White cards on it keep dark text. */
export function Glass({ children }: { children: React.ReactNode }) {
  return <div className={`${styles.section} mt-5`}>{children}</div>;
}

/** A round badge with someone's initials, or a company's. */
export function Initials({ name, square = false }: { name: string; square?: boolean }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center bg-brand-soft font-bold text-accent ${
        square ? "size-11 rounded-xl text-lg" : "size-9 rounded-full text-sm"
      }`}
    >
      {letters || "?"}
    </span>
  );
}

/** A small coloured label: waiting (amber), done (green) or neutral (grey). */
export function Pill({
  tone,
  children,
}: {
  tone: "wait" | "done" | "plain";
  children: React.ReactNode;
}) {
  const colors = {
    wait: "bg-[#fdf1e6] text-[#8a4b0f]",
    done: "bg-[#e6f6ec] text-[#1d6b3a]",
    plain: "bg-canvas text-muted",
  }[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors}`}
    >
      {children}
    </span>
  );
}

export const dateOf = (date: Date) =>
  date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
