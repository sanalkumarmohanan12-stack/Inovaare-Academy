"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The Profile button, next to Sign out, with the user's picture. */
export function ProfileLink({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <Link
      href="/profile"
      aria-current={path.startsWith("/profile") ? "page" : undefined}
      aria-label="Profile"
      className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1 xl:pr-4 xl:pl-1 whitespace-nowrap transition-colors hover:bg-white/20 aria-[current]:bg-white/20 aria-[current]:text-accent"
    >
      {children}
      {/* Only the picture where the bar is narrow. */}
      <span className="hidden xl:inline">Profile</span>
    </Link>
  );
}
