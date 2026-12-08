import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/** The signed-in user, or null. Deduplicated within a request. */
export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** For every page, action and route of the admin page. For anyone else, they don't exist. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}

/**
 * For pages that prospects don't have: dashboards, the profile and certificates. A prospect who opens one goes back to
 * their product tour.
 */
export async function requireLearner() {
  const user = await requireUser();
  if (user.audience === "PROSPECT") redirect("/welcome");
  return user;
}
