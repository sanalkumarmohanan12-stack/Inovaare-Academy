"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { startTour } from "@/lib/accounts";

const formSchema = z.object({
  name: z.string().trim().min(2, "Write your name").max(80, "That name is too long"),
  company: z.string().trim().min(2, "Write your company's name").max(120, "That name is too long"),
  email: z.email("Write a work email address").max(160),
  mayContact: z.literal("on").optional(),
  invite: z.string().max(64).optional(),
});

/** A prospect fills in the short form and starts touring the products. */
export async function explore(_: string | null, form: FormData): Promise<string | null> {
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const problem = await startTour({ ...parsed.data, mayContact: parsed.data.mayContact === "on" });
  if (problem) return problem;
  redirect("/welcome");
}
