import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { isAdmin, isSuperAdmin } from "./roles";

const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** The signed-in user, or null. Deduplicated within a request. */
export const getUser = cache(async () => (await getSession())?.user ?? null);

/** When the person signed in, in ms: each new sign-in gets the twins' welcome in the Library. */
export async function signedInAt() {
  return (await getSession())?.session.createdAt.getTime() ?? 0;
}

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** For every page, action and route of the admin page. For anyone else, they don't exist. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user.role)) notFound();
  return user;
}

/** For giving and taking away admin access. For anyone else, it doesn't exist. */
export async function requireSuperAdmin() {
  const user = await requireUser();
  if (!isSuperAdmin(user.role)) notFound();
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
