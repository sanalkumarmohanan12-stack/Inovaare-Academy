"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/session";

const nameSchema = z.string().trim().min(2, "Write your name").max(80, "That name is too long");

/** The name shown in the welcome, on the dashboard and on new certificates. */
export async function saveName(name: string): Promise<string | null> {
  const user = await requireLearner();
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return parsed.error.issues[0].message;
  await db.user.update({ where: { id: user.id }, data: { name: parsed.data } });
  revalidatePath("/", "layout");
  return null;
}
