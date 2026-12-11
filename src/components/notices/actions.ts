"use server";

import { markNoticesRead } from "@/lib/notifications";
import { requireUser } from "@/lib/session";

/** The person opened their bell: everything in it is seen. */
export async function seeNotices() {
  const user = await requireUser();
  await markNoticesRead(user.id);
}
