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
      className="flex items-center gap-2 rounded-full bg-white/70 p-1 xl:pr-4 xl:pl-1 whitespace-nowrap shadow-[0_1px_4px_rgb(13_23_48/0.12)] transition-colors hover:bg-white aria-[current]:bg-white aria-[current]:text-brand"
    >
      {children}
      {/* Only the picture where the bar is narrow. */}
      <span className="hidden xl:inline">Profile</span>
    </Link>
  );
}
