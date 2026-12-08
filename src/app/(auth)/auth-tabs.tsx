"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const options = [
  { segment: "sign-in", label: "Sign in" },
  { segment: "sign-up", label: "Sign up" },
];

export function AuthTabs() {
  const current = useSelectedLayoutSegment();
  // The prospects' form and the invitation page aren't signing in or up.
  if (current !== "sign-in" && current !== "sign-up") return null;
  return (
    <nav
      aria-label="Account"
      className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-brand-soft/80 p-1"
    >
      {options.map(({ segment, label }) => (
        <Link
          key={segment}
          href={`/${segment}`}
          replace
          aria-current={current === segment ? "page" : undefined}
          className="flex min-h-10 items-center justify-center rounded-lg font-semibold text-muted transition-all hover:text-brand-strong aria-[current=page]:bg-surface aria-[current=page]:text-brand-strong aria-[current=page]:shadow-[0_1px_3px_rgb(16_34_94/0.14)]"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
