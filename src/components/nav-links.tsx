"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard", label: "My learning", pages: /^\/(dashboard|lessons)/ },
  { href: "/welcome", label: "Products", pages: /^\/(welcome|products|courses)/ },
];

export function NavLinks() {
  const path = usePathname();
  return links.map(({ href, label, pages }) => (
    <Link
      key={href}
      href={href}
      aria-current={pages.test(path) ? "true" : undefined}
      className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/10 aria-[current]:bg-white/15 aria-[current]:text-glow sm:px-4"
    >
      {label}
    </Link>
  ));
}
