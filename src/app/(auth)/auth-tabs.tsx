"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const options = [
  { segment: "sign-in", label: "Sign in" },
  { segment: "sign-up", label: "Sign up" },
];

export function AuthTabs() {
  const current = useSelectedLayoutSegment();
  return (
    <nav
      aria-label="Account"
      className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-brand-soft p-1"
    >
      {options.map(({ segment, label }) => (
        <Link
          key={segment}
          href={`/${segment}`}
          replace
          aria-current={current === segment ? "page" : undefined}
          className="flex min-h-11 items-center justify-center rounded-lg text-lg font-semibold text-brand-strong transition-colors hover:bg-surface/60 aria-[current=page]:bg-brand aria-[current=page]:text-white"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
