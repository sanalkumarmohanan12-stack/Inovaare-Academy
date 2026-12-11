import type { Metadata } from "next";
import Link from "next/link";
import { Glyph } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { EMPLOYEE_DOMAINS } from "@/lib/employee-email";
import { isSuperAdmin } from "@/lib/roles";
import { requireAdmin } from "@/lib/session";
import { Glass, PeoplePage } from "../people/tabs";
import { Departments, People } from "./team-admin";

export const metadata: Metadata = { title: "Teams" };

/**
 * The Elevate team keeps the company's teams right: the list of departments, and for every employee their
 * department, designation, manager and whether they lead a team. Managers see everyone below them.
 */
export default async function TeamsPage() {
  const me = await requireAdmin();
  const [departments, people] = await Promise.all([
    db.department.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: { id: true, name: true, _count: { select: { users: true } } },
    }),
    db.user.findMany({
      where: { audience: "EMPLOYEE" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        departmentId: true,
        designation: true,
        managerId: true,
        managerEmail: true,
        isManager: true,
        teamSetAt: true,
        role: true,
        _count: { select: { reports: true } },
      },
    }),
  ]);
  const list = departments.map((d) => ({ id: d.id, name: d.name, people: d._count.users }));
  const rows = people.map(({ _count, ...p }) => ({ ...p, reports: _count.reports }));
  const managers = rows.filter((p) => p.isManager).length;
  const waiting = rows.filter((p) => !p.teamSetAt).length;

  return (
    <PeoplePage>
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent"
      >
        <Glyph name="back" className="size-4.5" />
        All trainings
      </Link>
      <h1 className="text-2xl font-bold">Teams</h1>
      <p className="mt-1 text-muted">
        Employees sign up with their {EMPLOYEE_DOMAINS.map((d) => `@${d}`).join(" or ")} email and
        tell us their department, designation and manager. Change anything here. A manager sees
        everyone below them on My team, their reports&apos; reports too.
      </p>
      <p className="mt-2 text-muted">
        Admin access is for members of the Elevate department.{" "}
        {isSuperAdmin(me.role)
          ? "As the super admin, you give it and take it away in the Admin column."
          : "The super admin gives it and takes it away."}
      </p>
      <p className="mt-2 text-sm text-muted">
        {rows.length} employees · {managers} lead a team · {waiting} still to fill in their details
      </p>

      <Glass>
        <h2 className="mb-4 text-xl font-bold">Departments</h2>
        <Departments departments={list} />
      </Glass>

      <Glass>
        <h2 className="mb-4 text-xl font-bold">People</h2>
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/30 p-10 text-center text-white/80">
            No employees yet.
          </p>
        ) : (
          <People people={rows} departments={list} superAdmin={isSuperAdmin(me.role)} />
        )}
      </Glass>
    </PeoplePage>
  );
}
