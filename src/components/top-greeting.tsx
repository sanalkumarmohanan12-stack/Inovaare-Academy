"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ADMIN_STUDIO, PROFILE, TOUR } from "@/lib/brand";

/**
 * The few words at the top of every page: "Good morning, Sanal". The twins do the real welcome after
 * signing in, and the page shows where the person is, so the bar only greets them. Admin and the
 * profile say what they are; prospects, on their one visit, are welcomed to the tour.
 */
export function TopGreeting({ name, prospect = false }: { name: string; prospect?: boolean }) {
  const path = usePathname();
  const partOfDay = useSyncExternalStore(everyMinute, partOfDayNow, () => null);
  const person = <strong className="font-bold text-accent">{name}</strong>;

  if (prospect) {
    return (
      <>
        Welcome, {person}, to {TOUR}
      </>
    );
  }
  if (/^\/admin(\/|$)/.test(path)) return ADMIN_STUDIO;
  if (/^\/profile(\/|$)/.test(path)) return PROFILE;
  // The time of day is the person's own, from their computer's clock: the server doesn't know it,
  // so the words appear once the page is in the browser.
  if (!partOfDay) return <span className="invisible">Good morning, {name}</span>;
  return (
    <span className="animate-[fade-in_0.4s_ease-out]">
      {partOfDay}, {person}
    </span>
  );
}

/** "Good morning" until noon, "Good afternoon" until 5 p.m., then "Good evening", by local time. */
function partOfDayNow() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Checks the time every minute, so a page left open greets the right part of the day. */
function everyMinute(changed: () => void) {
  const timer = window.setInterval(changed, 60_000);
  return () => window.clearInterval(timer);
}
