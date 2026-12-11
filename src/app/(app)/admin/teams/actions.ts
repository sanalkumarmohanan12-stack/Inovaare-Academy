"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { ELEVATE_DEPARTMENT, isSuperAdmin } from "@/lib/roles";
import { requireAdmin, requireSuperAdmin } from "@/lib/session";
import { DESIGNATION_MAX, linkWaitingReports, saveTeamDetails } from "@/lib/teams";

const refresh = () => revalidatePath("/", "layout");
const id = z.string().min(1).max(64);
const name = z.string().trim().min(2, "Write the department's name.").max(60);

/** Adds a department at the end of the list. Returns a problem, or null. */
export async function addDepartment(input: string): Promise<string | null> {
  await requireAdmin();
  const parsed = name.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const taken = await db.department.findFirst({
    where: { name: { equals: parsed.data, mode: "insensitive" } },
  });
  if (taken) return "There is a department with this name already.";
  const last = await db.department.aggregate({ _max: { order: true } });
  await db.department.create({ data: { name: parsed.data, order: (last._max.order ?? 0) + 1 } });
  refresh();
  return null;
}

/** Renames a department. Returns a problem, or null. */
export async function renameDepartment(
  departmentId: string,
  input: string,
): Promise<string | null> {
  await requireAdmin();
  const parsed = z.object({ id, name }).safeParse({ id: departmentId, name: input });
  if (!parsed.success) return parsed.error.issues[0].message;
  const taken = await db.department.findFirst({
    where: { name: { equals: parsed.data.name, mode: "insensitive" }, id: { not: departmentId } },
  });
  if (taken) return "There is a department with this name already.";
  await db.department.update({ where: { id: departmentId }, data: { name: parsed.data.name } });
  refresh();
  return null;
}

/** Removes a department. Its people keep everything else, and choose a department again on their profile. */
export async function removeDepartment(departmentId: string): Promise<string | null> {
  await requireAdmin();
  if (!id.safeParse(departmentId).success) return "That department isn't there.";
  if (departmentId === ELEVATE_DEPARTMENT) {
    return "Elevate stays: its members are the ones who can be admins.";
  }
  await db.department.delete({ where: { id: departmentId } }).catch(() => null);
  refresh();
  return null;
}

const person = z.object({
  userId: id,
  departmentId: id.nullable(),
  designation: z.string().max(DESIGNATION_MAX),
  managerId: id.nullable(),
  isManager: z.boolean(),
});

/** Sets an employee's department, designation, manager and whether they lead a team. Returns a problem, or null. */
export async function savePerson(input: z.input<typeof person>): Promise<string | null> {
  const me = await requireAdmin();
  const parsed = person.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { userId, ...details } = parsed.data;
  const found = await db.user.findUnique({
    where: { id: userId },
    select: { audience: true, email: true, role: true },
  });
  if (found?.audience !== "EMPLOYEE") return "Only employees have team details.";
  // Admin access is the super admin's to give and take away: an admin can't change the super admin's details, or
  // move another admin out of Elevate, which would take their access away.
  if (!isSuperAdmin(me.role)) {
    if (found.role === "SUPER_ADMIN") return "Only the super admin can change their own details.";
    if (found.role === "ADMIN" && userId !== me.id && details.departmentId !== ELEVATE_DEPARTMENT) {
      return "Moving an admin out of Elevate takes their admin access away. Only the super admin can do that.";
    }
  }
  const problem = await saveTeamDetails(userId, { ...details, managerEmail: null });
  if (problem) return problem.replace("reports to you", "reports to this person");
  if (details.isManager) await linkWaitingReports({ id: userId, email: found.email });
  refresh();
  return null;
}

/**
 * Gives or takes away admin access. Only the super admin can, and only members of the Elevate department can be
 * admins. Returns a problem, or null.
 */
export async function setAdmin(userId: string, admin: boolean): Promise<string | null> {
  const me = await requireSuperAdmin();
  if (!id.safeParse(userId).success) return "That person isn't there.";
  if (userId === me.id) return "You are the super admin already.";
  const found = await db.user.findUnique({
    where: { id: userId },
    select: { audience: true, departmentId: true, role: true },
  });
  if (!found) return "That person isn't there.";
  if (found.role === "SUPER_ADMIN") return "A super admin keeps their access.";
  if (admin && (found.audience !== "EMPLOYEE" || found.departmentId !== ELEVATE_DEPARTMENT)) {
    return "Only members of the Elevate department can be admins. Put them in Elevate first.";
  }
  await db.user.update({ where: { id: userId }, data: { role: admin ? "ADMIN" : "LEARNER" } });
  refresh();
  return null;
}
