"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { acceptInvite } from "@/lib/accounts";

const formSchema = z
  .object({
    token: z.string().max(64),
    username: z
      .string()
      .trim()
      .min(4, "The user ID needs at least 4 characters")
      .max(30, "The user ID can have at most 30 characters")
      .regex(/^[A-Za-z0-9_.]+$/, "Use letters, numbers, dots and underscores only"),
    password: z.string().min(10, "The password needs at least 10 characters").max(128),
    again: z.string(),
  })
  .refine((f) => f.password === f.again, { message: "The two passwords aren't the same" });

/** Someone at a customer company makes their account from an invitation. */
export async function join(_: string | null, form: FormData): Promise<string | null> {
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const { token, username, password } = parsed.data;
  const problem = await acceptInvite(token, { username, password });
  if (problem) return problem;
  redirect("/welcome");
}
