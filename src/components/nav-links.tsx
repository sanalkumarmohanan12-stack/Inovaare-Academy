"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TO_LIBRARY } from "@/lib/page-transitions";

const links = [
  { href: "/dashboard", label: "My Learning Dashboard", pages: /^\/(dashboard|lessons)/ },
  { href: "/welcome", label: "Library", pages: /^\/(welcome|products|courses)/ },
];

const admin = { href: "/admin", label: "Admin", pages: /^\/admin/ };

/** Prospects only tour the products. */
const tour = [{ href: "/welcome", label: "Products", pages: /^\/(welcome|products|courses)/ }];

export function NavLinks({ isAdmin, prospect = false }: { isAdmin: boolean; prospect?: boolean }) {
  const path = usePathname();
  const shown = prospect ? tour : isAdmin ? [...links, admin] : links;
  return shown.map(({ href, label, pages }) => (
    <Link
      key={href}
      href={href}
      transitionTypes={href === "/welcome" ? TO_LIBRARY : undefined}
      aria-current={pages.test(path) ? "true" : undefined}
      className="whitespace-nowrap rounded-full px-3 py-1.5 transition-colors hover:bg-white/10 aria-[current]:bg-white/15 aria-[current]:text-accent sm:px-4"
    >
      {label}
    </Link>
  ));
}
