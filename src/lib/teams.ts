import "server-only";
import { db } from "./db";
import { ELEVATE_DEPARTMENT } from "./roles";

// Teams at Inovaare. Each employee has a department, a designation (their job title in their own words) and the manager
// they report to; some are managers. A manager sees the trainings of everyone below them: their own team, and the teams
// of the managers who report to them, and so on up. Employees fill this in after signing in (/setup) and can change it
// on their profile; admins control all of it (/admin/teams).

/** The longest designation. */
export const DESIGNATION_MAX = 80;

/** Departments, in their order. */
export const listDepartments = () =>
  db.department.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });

/** Employees who lead a team, for choosing a manager. */
export const listManagers = () =>
  db.user.findMany({
    where: { audience: "EMPLOYEE", isManager: true, accessRemovedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      designation: true,
      department: { select: { name: true } },
    },
  });

/** Someone's team details, for their form. */
export const teamDetailsOf = (userId: string) =>
  db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      departmentId: true,
      designation: true,
      managerId: true,
      managerEmail: true,
      isManager: true,
      teamSetAt: true,
      manager: { select: { name: true } },
    },
  });

/** Employees are asked for their team details once, after signing in. */
export async function needsTeamDetails(user: { id: string; audience?: string | null }) {
  if (user.audience !== "EMPLOYEE") return false;
  const found = await db.user.findUnique({ where: { id: user.id }, select: { teamSetAt: true } });
  return found !== null && found.teamSetAt === null;
}

/** Whether `managerId` is `userId` or reports to them, at any level: choosing them would make a loop. */
async function isBelowOrSelf(managerId: string, userId: string) {
  let current: string | null = managerId;
  for (let steps = 0; current && steps < 50; steps++) {
    if (current === userId) return true;
    const next: { managerId: string | null } | null = await db.user.findUnique({
      where: { id: current },
      select: { managerId: true },
    });
    current = next?.managerId ?? null;
  }
  return false;
}

export type TeamDetails = {
  departmentId: string | null;
  designation: string;
  /** The manager chosen from the list, or null. */
  managerId: string | null;
  /** Or the manager's work email, when they aren't in Elevate yet. */
  managerEmail: string | null;
  isManager: boolean;
};

/** Saves someone's team details. Returns a problem, or null. */
export async function saveTeamDetails(userId: string, details: TeamDetails) {
  const designation = details.designation.trim().slice(0, DESIGNATION_MAX);
  if (details.departmentId) {
    const found = await db.department.findUnique({ where: { id: details.departmentId } });
    if (!found) return "Choose a department from the list.";
  }
  let managerId: string | null = null;
  let managerEmail: string | null = null;
  if (details.managerId) {
    const manager = await db.user.findUnique({
      where: { id: details.managerId },
      select: { isManager: true, audience: true },
    });
    if (!manager || manager.audience !== "EMPLOYEE") return "Choose your manager from the list.";
    if (await isBelowOrSelf(details.managerId, userId)) {
      return "That person reports to you, so they can't be your manager.";
    }
    managerId = details.managerId;
    // Someone reports to them now, so they lead a team.
    if (!manager.isManager) {
      await db.user.update({ where: { id: managerId }, data: { isManager: true } });
    }
  } else if (details.managerEmail) {
    const email = details.managerEmail.trim().toLowerCase();
    // Already in Elevate: link them straight away.
    const known = await db.user.findUnique({
      where: { email },
      select: { id: true, audience: true },
    });
    if (known?.audience === "EMPLOYEE" && known.id !== userId) {
      if (await isBelowOrSelf(known.id, userId)) {
        return "That person reports to you, so they can't be your manager.";
      }
      managerId = known.id;
      await db.user.update({ where: { id: known.id }, data: { isManager: true } });
    } else managerEmail = email;
  }
  await db.user.update({
    where: { id: userId },
    data: {
      departmentId: details.departmentId,
      designation: designation || null,
      managerId,
      managerEmail,
      isManager: details.isManager,
      teamSetAt: new Date(),
    },
  });
  // Admin access is for the Elevate team: an admin who leaves it loses it. The super admin keeps theirs.
  if (details.departmentId !== ELEVATE_DEPARTMENT) {
    await db.user.updateMany({ where: { id: userId, role: "ADMIN" }, data: { role: "LEARNER" } });
  }
  return null;
}

/**
 * People who named this person as their manager by email before they joined: they now report to them, and they lead a
 * team. Called when someone fills in their team details.
 */
export async function linkWaitingReports(user: { id: string; email: string }) {
  const { count } = await db.user.updateMany({
    where: { managerEmail: user.email.toLowerCase(), managerId: null, id: { not: user.id } },
    data: { managerId: user.id, managerEmail: null },
  });
  if (count > 0) await db.user.update({ where: { id: user.id }, data: { isManager: true } });
  return count;
}

/** Everyone below a manager: their team, their managers' teams, and so on, with how far down each is (1 = direct). */
export async function peopleBelow(managerId: string) {
  const people: { id: string; level: number }[] = [];
  const seen = new Set([managerId]);
  let level = 1;
  let current = [managerId];
  while (current.length > 0 && level <= 20) {
    const next = await db.user.findMany({
      where: { managerId: { in: current }, accessRemovedAt: null },
      select: { id: true },
    });
    current = next.map((p) => p.id).filter((id) => !seen.has(id));
    for (const id of current) {
      seen.add(id);
      people.push({ id, level });
    }
    level++;
  }
  return people;
}

/** Whether someone sees a team: they lead one, or people report to them. */
export async function leadsTeam(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isManager: true, _count: { select: { reports: true } } },
  });
  return Boolean(user && (user.isManager || user._count.reports > 0));
}

/**
 * Everyone below a manager, with their team details and their assigned trainings: done, due or overdue. People
 * directly in their team come first.
 */
export async function teamOverview(managerId: string) {
  const below = await peopleBelow(managerId);
  if (below.length === 0) return [];
  const levels = new Map(below.map((p) => [p.id, p.level]));
  const ids = below.map((p) => p.id);
  const [people, assignments, certificates] = await Promise.all([
    db.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        email: true,
        designation: true,
        isManager: true,
        department: { select: { name: true } },
        manager: { select: { id: true, name: true } },
      },
    }),
    db.assignment.findMany({
      where: { userId: { in: ids } },
      select: { userId: true, productId: true, dueAt: true, product: { select: { name: true } } },
      orderBy: { dueAt: "asc" },
    }),
    db.certificate.groupBy({
      by: ["userId"],
      where: { userId: { in: ids } },
      _count: { _all: true },
    }),
  ]);
  // How far each person is in each assigned training: finished with a certificate or every published topic.
  const progress = new Map<string, { done: boolean; percent: number }>();
  for (const productId of new Set(assignments.map((a) => a.productId))) {
    const userIds = assignments.filter((a) => a.productId === productId).map((a) => a.userId);
    const [lessons, certifiedHere] = await Promise.all([
      db.lesson.findMany({
        where: { module: { course: { productId, published: true } } },
        select: { id: true },
      }),
      db.certificate.findMany({
        where: { productId, userId: { in: userIds } },
        select: { userId: true },
      }),
    ]);
    const counts = lessons.length
      ? await db.lessonProgress.groupBy({
          by: ["userId"],
          where: { userId: { in: userIds }, lessonId: { in: lessons.map((l) => l.id) } },
          _count: { _all: true },
        })
      : [];
    const doneCount = new Map(counts.map((c) => [c.userId, c._count._all]));
    const withCertificate = new Set(certifiedHere.map((c) => c.userId));
    for (const userId of userIds) {
      const count = doneCount.get(userId) ?? 0;
      const done = withCertificate.has(userId) || (lessons.length > 0 && count >= lessons.length);
      const percent = done ? 100 : lessons.length ? Math.round((count / lessons.length) * 100) : 0;
      progress.set(`${productId}:${userId}`, { done, percent });
    }
  }
  const certified = new Map(certificates.map((c) => [c.userId, c._count._all]));
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  // Due dates are the end of a day in UTC, so days are counted by calendar day.
  const startOfDay = (date: Date) =>
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return people
    .map((person) => {
      const trainings = assignments
        .filter((a) => a.userId === person.id)
        .map((a) => {
          const { done, percent } = progress.get(`${a.productId}:${person.id}`) ?? {
            done: false,
            percent: 0,
          };
          const left = a.dueAt.getTime() - now;
          return {
            productId: a.productId,
            name: a.product.name,
            dueAt: a.dueAt,
            percent,
            /** Whole days until it is due: 0 on the day, negative once it is late. */
            days: Math.round((startOfDay(a.dueAt) - startOfDay(new Date(now))) / DAY),
            status: done ? "done" : left < 0 ? "overdue" : "due",
          } as const;
        });
      return {
        ...person,
        level: levels.get(person.id) ?? 1,
        trainings,
        pending: trainings.filter((t) => t.status !== "done").length,
        overdue: trainings.filter((t) => t.status === "overdue").length,
        certificates: certified.get(person.id) ?? 0,
      };
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}
