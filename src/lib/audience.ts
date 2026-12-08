import "server-only";
import { cache } from "react";
import type { Audience } from "@/generated/prisma/enums";
import { getUser } from "./session";

// Inovaare Elevate has three Learning Studios: employees, customers and prospects. Every list and page of trainings asks
// here what the viewer may see, so that nobody finds a training that wasn't ticked for them on the admin page.

export const AUDIENCES = {
  EMPLOYEE: { name: "Employees", one: "Employee" },
  CUSTOMER: { name: "Customers", one: "Customer" },
  PROSPECT: { name: "Prospects", one: "Prospect" },
} as const satisfies Record<Audience, { name: string; one: string }>;
export const AUDIENCE_IDS = Object.keys(AUDIENCES) as Audience[];
export type { Audience };

export const audienceOf = (user: { audience?: string | null } | null | undefined): Audience =>
  user?.audience === "CUSTOMER" || user?.audience === "PROSPECT" ? user.audience : "EMPLOYEE";

/** The viewer's audience. Deduplicated within a request. */
export const getAudience = cache(async () => audienceOf(await getUser()));

/** Trainings in the library of this audience. */
export const productsFor = (audience: Audience) =>
  ({ hidden: false, disabled: false, audiences: { has: audience } }) as const;

/** Courses that this audience can take. Prospects only tour: they never get a final assessment. */
export const coursesFor = (audience: Audience) => ({
  published: true,
  product: { disabled: false, audiences: { has: audience } },
  ...(audience === "PROSPECT" ? { kind: { not: "ASSESSMENT" as const } } : {}),
});

/** Prospects don't have dashboards, profiles, assessments or certificates. */
export const isProspect = (user: { audience?: string | null } | null | undefined) =>
  audienceOf(user) === "PROSPECT";
