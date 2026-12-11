"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { DESIGNATION_MAX, linkWaitingReports, saveTeamDetails } from "@/lib/teams";

const schema = z.object({
  departmentId: z.string().min(1, "Choose your department.").max(64),
  designation: z.string().trim().min(2, "Write your designation.").max(DESIGNATION_MAX),
  managerId: z.string().max(64).nullable(),
  managerEmail: z.email("Write your manager's work email.").max(200).nullable(),
  isManager: z.boolean(),
});
export type TeamInput = z.input<typeof schema>;

/** Saves the signed-in employee's department, designation and manager. Returns a problem, or null. */
export async function saveMyTeam(input: TeamInput): Promise<string | null> {
  const user = await requireUser();
  if (user.audience !== "EMPLOYEE") return "Only Inovaare's own people have team details.";
  const parsed = schema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const problem = await saveTeamDetails(user.id, {
    ...parsed.data,
    managerId: parsed.data.managerId || null,
    managerEmail: parsed.data.managerId ? null : parsed.data.managerEmail || null,
  });
  if (problem) return problem;
  await linkWaitingReports(user);
  revalidatePath("/", "layout");
  return null;
}
