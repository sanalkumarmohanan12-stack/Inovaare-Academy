"use client";

import { usePathname } from "next/navigation";
import { ADMIN_STUDIO, DASHBOARD, LIBRARY, PROFILE, STUDIO, TOUR } from "@/lib/brand";

/** The name of the space this page is in, for the welcome at the top. */
export function SpaceName({ prospect = false }: { prospect?: boolean }) {
  const path = usePathname();
  // Prospects only have the tour.
  if (prospect) return TOUR;
  if (/^\/admin(\/|$)/.test(path)) return ADMIN_STUDIO;
  if (/^\/dashboard(\/|$)/.test(path)) return DASHBOARD;
  if (/^\/profile(\/|$)/.test(path)) return PROFILE;
  // The shelves of trainings. A training's own pages are the Learning Studio.
  if (/^\/(welcome(\/|$)|courses$)/.test(path)) return LIBRARY;
  return STUDIO;
}
