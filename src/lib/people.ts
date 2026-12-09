import "server-only";
import { db } from "./db";

// The admin's view of the people outside Inovaare: customer companies with their people and invitations, and the
// prospects who toured the products.

/** Every customer company, with its people, how far they are, and the invitations that are still open. */
export async function listCompanies() {
  const companies = await db.company.findMany({
    orderBy: { name: "asc" },
    include: {
      users: {
        where: { audience: "CUSTOMER" },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          createdAt: true,
          accessRemovedAt: true,
          _count: { select: { progress: true, certificates: true } },
          sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
        },
      },
      invites: {
        where: { usedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  return companies.map((company) => ({
    ...company,
    users: company.users.map(({ sessions, _count, ...user }) => ({
      ...user,
      topics: _count.progress,
      certificates: _count.certificates,
      lastSeen: sessions[0]?.updatedAt ?? null,
    })),
  }));
}
export type CompanyView = Awaited<ReturnType<typeof listCompanies>>[number];

/** Everyone who filled in the tour form, newest first, with the products they looked at. */
export async function listProspects() {
  const prospects = await db.user.findMany({
    where: { audience: "PROSPECT" },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      email: true,
      companyName: true,
      mayContact: true,
      createdAt: true,
      sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
      progress: {
        select: {
          completedAt: true,
          lesson: {
            select: {
              module: { select: { course: { select: { product: { select: { name: true } } } } } },
            },
          },
        },
      },
    },
  });
  return prospects.map(({ sessions, progress, ...prospect }) => {
    const toured = new Map<string, number>();
    for (const p of progress) {
      const name = p.lesson.module.course.product.name;
      toured.set(name, (toured.get(name) ?? 0) + 1);
    }
    const latest = [sessions[0]?.updatedAt, ...progress.map((p) => p.completedAt)]
      .filter((d): d is Date => d instanceof Date)
      .sort((a, b) => b.getTime() - a.getTime())[0];
    return {
      ...prospect,
      lastSeen: latest ?? prospect.createdAt,
      topics: progress.length,
      toured: [...toured].map(([name, topics]) => ({ name, topics })),
    };
  });
}
export type ProspectView = Awaited<ReturnType<typeof listProspects>>[number];

/** Prospects the admin sent a personal tour link, newest first: still open, or used in the last 30 days. */
export async function listTourInvites() {
  const month = new Date(Date.now() - 30 * 86_400_000);
  return db.tourInvite.findMany({
    where: { OR: [{ expiresAt: { gt: new Date() } }, { usedAt: { gt: month } }] },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}
