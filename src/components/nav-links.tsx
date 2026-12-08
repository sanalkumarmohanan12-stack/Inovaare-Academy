"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TO_LIBRARY } from "@/lib/page-transitions";

const links = [
  { href: "/dashboard", label: "My Learning Dashboard", pages: /^\/(dashboard|lessons)/ },
  { href: "/welcome", label: "Library", pages: /^\/(welcome|products|courses)/ },
];

const admin = { href: "/admin", label: "Admin", pages: /^\/admin/ };

export function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return (isAdmin ? [...links, admin] : links).map(({ href, label, pages }) => (
    <Link
      key={href}
      href={href}
      transitionTypes={href === "/welcome" ? TO_LIBRARY : undefined}
      aria-current={pages.test(path) ? "true" : undefined}
      className="whitespace-nowrap rounded-full px-3 py-1.5 transition-colors hover:bg-white/60 aria-[current]:text-brand sm:px-4"
    >
      {label}
    </Link>
  ));
}
