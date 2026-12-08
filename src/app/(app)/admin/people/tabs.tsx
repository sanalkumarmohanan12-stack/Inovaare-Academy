import Link from "next/link";
import { Glyph } from "@/components/admin/ui";

const TABS = [
  { href: "/admin/people", label: "Customers" },
  { href: "/admin/people/prospects", label: "Prospects" },
] as const;

/** The title of the People page, and its two lists as tabs. */
export function PeopleHeader({
  current,
  intro,
}: {
  current: (typeof TABS)[number]["href"];
  intro: string;
}) {
  return (
    <>
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand"
      >
        <Glyph name="back" className="size-4.5" />
        All trainings
      </Link>
      <h1 className="text-3xl font-bold">People</h1>
      <p className="mt-1 text-muted">{intro}</p>
      <nav aria-label="People" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === current ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-[3px] px-4 py-2.5 font-semibold ${
              tab.href === current
                ? "border-brand text-brand"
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

export const dateOf = (date: Date) =>
  date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
