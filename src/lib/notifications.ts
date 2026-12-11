import "server-only";
import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import type { Audience } from "@/generated/prisma/enums";
import { db } from "./db";
import { contentOf, emailReady, noticeEmail, sendEmail, signaturePng } from "./email";
import { firstName } from "./first-name";
import { peopleBelow } from "./teams";

// Notifications that the Elevate team sends from the admin page (/admin/notifications): a new training is out, or a
// training is assigned with a due date. Everyone it goes to gets a copy (NoticeDelivery): an item under the bell at the
// top of the page, and an email with a personal link (/go/…) that opens the training, through sign-in when needed.

/** Whom a notice goes to. Always only people who can open the training. */
export type Target =
  | { to: "everyone" }
  | { to: "employees" }
  | { to: "company"; companyId: string }
  | { to: "people"; userIds: string[] };

/** The most people one notice goes to, so that one click can't flood the mail server. */
export const MOST_PEOPLE = 2000;

/** Trainings that can be sent: in the library, with a published course, for employees or customers. */
export async function sendableTrainings() {
  const products = await db.product.findMany({
    where: {
      hidden: false,
      disabled: false,
      audiences: { hasSome: ["EMPLOYEE", "CUSTOMER"] },
      courses: { some: { published: true } },
    },
    orderBy: [{ section: "asc" }, { order: "asc" }],
    select: { id: true, slug: true, name: true, section: true, audiences: true },
  });
  return products.map((p) => ({
    ...p,
    audiences: p.audiences.filter((a): a is Exclude<Audience, "PROSPECT"> => a !== "PROSPECT"),
  }));
}
export type SendableTraining = Awaited<ReturnType<typeof sendableTrainings>>[number];

/** People who can be chosen one by one: employees and customers who can sign in. */
export async function choosablePeople() {
  return db.user.findMany({
    where: { audience: { in: ["EMPLOYEE", "CUSTOMER"] }, accessRemovedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      audience: true,
      company: { select: { name: true } },
    },
  });
}

/** The people a notice about this training would go to, before leaving out those who have finished it. */
async function peopleFor(product: SendableTraining, target: Target) {
  const audiences = product.audiences.filter((a) => target.to !== "employees" || a === "EMPLOYEE");
  return db.user.findMany({
    where: {
      accessRemovedAt: null,
      audience: {
        in: target.to === "company" ? audiences.filter((a) => a === "CUSTOMER") : audiences,
      },
      ...(target.to === "company" ? { companyId: target.companyId } : {}),
      ...(target.to === "people" ? { id: { in: target.userIds } } : {}),
    },
    select: { id: true, name: true, email: true },
  });
}

/**
 * Of these people, those who have finished the training: they have its certificate, or have completed every topic of
 * its published courses.
 */
export async function finishedAmong(productId: string, userIds: string[]) {
  if (userIds.length === 0) return new Set<string>();
  const [certified, lessons] = await Promise.all([
    db.certificate.findMany({
      where: { productId, userId: { in: userIds } },
      select: { userId: true },
    }),
    db.lesson.findMany({
      where: { module: { course: { productId, published: true } } },
      select: { id: true },
    }),
  ]);
  const done = new Set(certified.map((c) => c.userId));
  if (lessons.length > 0) {
    const counts = await db.lessonProgress.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, lessonId: { in: lessons.map((l) => l.id) } },
      _count: { _all: true },
    });
    for (const c of counts) if (c._count._all >= lessons.length) done.add(c.userId);
  }
  return done;
}

/** How many people a notice would go to, and how many are left out because they have finished the training. */
export async function countRecipients(product: SendableTraining, target: Target) {
  const people = await peopleFor(product, target);
  const finished = await finishedAmong(
    product.id,
    people.map((p) => p.id),
  );
  return { people: people.length - finished.size, finished: finished.size };
}

/** The end of the day of a date written as yyyy-mm-dd, in UTC, so that "due 15 Jan" means all of 15 January. */
export const endOfDay = (day: string) => new Date(`${day}T23:59:59.999Z`);

/** The address of the app as people outside see it, for links in emails. */
export async function appOrigin() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/$/, "");
  const all = await headers();
  const host = all.get("x-forwarded-host") ?? all.get("host") ?? "localhost:3000";
  const proto = all.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** What happened when a notice was sent. */
export type SendResult = {
  people: number;
  /** Left out because they have finished the training. */
  finished: number;
  emailed: number;
  /** People whose email couldn't be sent, and why (the first reason). */
  failed: number;
  problem: string | null;
  /**
   * Without email set up: each person's email, ready to open in Outlook or another email app and send by hand, with
   * their personal link in it. The first MOST_DRAFTS.
   */
  drafts: {
    to: string;
    name: string;
    subject: string;
    body: string;
    html: string;
    /** The email's content alone, from the greeting to the signature, to paste into a new Outlook message. */
    content: string;
  }[];
  /** The signature's logo (PNG, base64) that the drafts' html shows as cid:elevate-signature. */
  logo: string | null;
};

/** The most emails to give back for sending by hand. */
const MOST_DRAFTS = 100;

/**
 * Sends a notice: records it, gives everyone their copy under the bell, assigns the training with its due date, and
 * emails each person their personal link. People who have finished the training are left out.
 */
export async function sendNotice(input: {
  product: SendableTraining;
  kind: "LAUNCH" | "ASSIGNMENT";
  target: Target;
  sentTo: string;
  dueAt: Date | null;
  message: string | null;
  sentById: string;
}): Promise<SendResult> {
  const { product, kind, dueAt, message } = input;
  const everyone = await peopleFor(product, input.target);
  const finished = await finishedAmong(
    product.id,
    everyone.map((p) => p.id),
  );
  const people = everyone.filter((p) => !finished.has(p.id)).slice(0, MOST_PEOPLE);
  const result: SendResult = {
    people: people.length,
    finished: finished.size,
    emailed: 0,
    failed: 0,
    problem: null,
    drafts: [],
    logo: null,
  };
  if (people.length === 0) return result;

  const copies = people.map((person) => ({ person, token: randomBytes(24).toString("base64url") }));
  const notice = await db.$transaction(async (tx) => {
    const notice = await tx.notice.create({
      data: {
        kind,
        productId: product.id,
        message,
        dueAt: kind === "ASSIGNMENT" ? dueAt : null,
        sentTo: input.sentTo,
        sentById: input.sentById,
      },
    });
    await tx.noticeDelivery.createMany({
      data: copies.map(({ person, token }) => ({
        id: token,
        noticeId: notice.id,
        userId: person.id,
      })),
    });
    if (kind === "ASSIGNMENT" && dueAt) {
      for (const { person } of copies) {
        await tx.assignment.upsert({
          where: { userId_productId: { userId: person.id, productId: product.id } },
          create: { userId: person.id, productId: product.id, dueAt, noticeId: notice.id },
          update: { dueAt, noticeId: notice.id },
        });
      }
    }
    return notice;
  });

  const origin = await appOrigin();
  const emailFor = (person: (typeof people)[number], token: string) =>
    noticeEmail({
      name: firstName(person.name) || person.name,
      training: product.name,
      kind,
      dueAt: notice.dueAt,
      message,
      link: `${origin}/go/${token}`,
    });
  if (!emailReady()) {
    result.problem = "Email isn't set up on the server, so the app didn't email it.";
    result.drafts = copies.slice(0, MOST_DRAFTS).map(({ person, token }) => {
      const email = emailFor(person, token);
      return {
        to: person.email,
        name: person.name,
        subject: email.subject,
        body: email.text,
        html: email.html,
        content: contentOf(email.html),
      };
    });
    result.logo = signaturePng();
    return result;
  }
  for (const { person, token } of copies) {
    const problem = await sendEmail(person.email, emailFor(person, token));
    await db.noticeDelivery.update({
      where: { id: token },
      data: problem ? { emailProblem: problem } : { emailedAt: new Date() },
    });
    if (problem) {
      result.failed++;
      result.problem ??= problem;
    } else result.emailed++;
  }
  return result;
}

/** Sent notices, newest first, with how far their people have got. */
export async function listNotices() {
  const notices = await db.notice.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      product: { select: { name: true, slug: true } },
      sentBy: { select: { name: true } },
      deliveries: { select: { userId: true, emailedAt: true, openedAt: true } },
    },
  });
  const now = Date.now();
  return Promise.all(
    notices.map(async (n) => {
      const ids = n.deliveries.map((d) => d.userId);
      const finished = await finishedAmong(n.productId, ids);
      return {
        id: n.id,
        kind: n.kind,
        training: n.product.name,
        slug: n.product.slug,
        sentTo: n.sentTo,
        sentBy: n.sentBy?.name ?? null,
        message: n.message,
        dueAt: n.dueAt,
        late: n.dueAt !== null && n.dueAt.getTime() < now,
        createdAt: n.createdAt,
        people: ids.length,
        emailed: n.deliveries.filter((d) => d.emailedAt).length,
        opened: n.deliveries.filter((d) => d.openedAt).length,
        finished: finished.size,
        overdue:
          n.kind === "ASSIGNMENT" && n.dueAt && n.dueAt.getTime() < now
            ? ids.length - finished.size
            : 0,
      };
    }),
  );
}

/** The latest notices under someone's bell, and how many they haven't seen. */
export async function myNotices(userId: string) {
  const [items, unread] = await Promise.all([
    db.noticeDelivery.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        readAt: true,
        createdAt: true,
        notice: {
          select: {
            kind: true,
            message: true,
            dueAt: true,
            product: { select: { name: true } },
          },
        },
      },
    }),
    db.noticeDelivery.count({ where: { userId, readAt: null } }),
  ]);
  return {
    unread,
    items: items.map((d) => ({
      id: d.id,
      unread: d.readAt === null,
      createdAt: d.createdAt,
      kind: d.notice.kind,
      training: d.notice.product.name,
      message: d.notice.message,
      dueAt: d.notice.dueAt,
    })),
  };
}

/** Marks everything under someone's bell as seen. */
export async function markNoticesRead(userId: string) {
  const now = new Date();
  await Promise.all([
    db.noticeDelivery.updateMany({ where: { userId, readAt: null }, data: { readAt: now } }),
    // A manager has seen their team's notifications too. Their team's own copies stay unread.
    db.user.update({ where: { id: userId }, data: { teamNoticesSeenAt: now } }),
  ]);
}

const MOST_TEAM_ITEMS = 12;

/**
 * For a manager: the notifications sent to the people below them, one item per notification, with who in their team
 * got it and, for an assignment, how many of them have completed it. Only people below them: never their own
 * notifications, or those of their manager and above.
 */
export async function teamNotices(managerId: string) {
  const [below, manager] = await Promise.all([
    peopleBelow(managerId),
    db.user.findUnique({ where: { id: managerId }, select: { teamNoticesSeenAt: true } }),
  ]);
  if (below.length === 0) return { unread: 0, items: [] };
  const deliveries = await db.noticeDelivery.findMany({
    where: { userId: { in: below.map((p) => p.id) } },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      userId: true,
      user: { select: { name: true } },
      notice: {
        select: {
          id: true,
          kind: true,
          message: true,
          dueAt: true,
          createdAt: true,
          productId: true,
          product: { select: { name: true, slug: true } },
        },
      },
    },
  });
  const groups = new Map<
    string,
    { notice: (typeof deliveries)[number]["notice"]; people: { id: string; name: string }[] }
  >();
  for (const d of deliveries) {
    const group = groups.get(d.notice.id) ?? { notice: d.notice, people: [] };
    group.people.push({ id: d.userId, name: d.user.name });
    groups.set(d.notice.id, group);
  }
  const seen = manager?.teamNoticesSeenAt?.getTime() ?? 0;
  const all = [...groups.values()];
  const items = await Promise.all(
    all.slice(0, MOST_TEAM_ITEMS).map(async ({ notice, people }) => {
      const finished =
        notice.kind === "ASSIGNMENT"
          ? (
              await finishedAmong(
                notice.productId,
                people.map((p) => p.id),
              )
            ).size
          : null;
      return {
        id: notice.id,
        unread: notice.createdAt.getTime() > seen,
        createdAt: notice.createdAt,
        kind: notice.kind,
        training: notice.product.name,
        message: notice.message,
        dueAt: notice.dueAt,
        people: people.map((p) => p.name),
        finished,
      };
    }),
  );
  return { unread: all.filter((g) => g.notice.createdAt.getTime() > seen).length, items };
}

/**
 * Opens a personal link: records the first time, and says which training it is for. Null if there is no such link,
 * or its training is gone.
 */
export async function openDelivery(token: string) {
  const delivery = await db.noticeDelivery.findUnique({
    where: { id: token },
    select: {
      userId: true,
      openedAt: true,
      notice: { select: { product: { select: { slug: true, disabled: true } } } },
    },
  });
  if (!delivery || delivery.notice.product.disabled) return null;
  if (!delivery.openedAt) {
    const now = new Date();
    await db.noticeDelivery.update({
      where: { id: token },
      data: { openedAt: now, readAt: now },
    });
  }
  return { userId: delivery.userId, slug: delivery.notice.product.slug };
}

/** The due dates of someone's assigned trainings that they haven't finished, by the training's slug, and if late. */
export async function myDueDates(userId: string) {
  const assignments = await db.assignment.findMany({
    where: { userId },
    select: { dueAt: true, productId: true, product: { select: { slug: true } } },
  });
  const due = new Map<string, { dueAt: Date; late: boolean }>();
  const now = Date.now();
  for (const a of assignments) {
    const finished = await finishedAmong(a.productId, [userId]);
    if (!finished.has(userId))
      due.set(a.product.slug, { dueAt: a.dueAt, late: a.dueAt.getTime() < now });
  }
  return due;
}

/** "All employees", "Customers at Acme Health", "3 people": whom a notice went to, for the list of sent notices. */
export async function describeTarget(target: Target) {
  if (target.to === "everyone") return "Everyone with access";
  if (target.to === "employees") return "All employees";
  if (target.to === "company") {
    const company = await db.company.findUnique({
      where: { id: target.companyId },
      select: { name: true },
    });
    return `Customers at ${company?.name ?? "a company"}`;
  }
  return target.userIds.length === 1 ? "1 person" : `${target.userIds.length} people`;
}
