"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { INVITE_DAYS, TOUR_DAYS, newInviteToken } from "@/lib/accounts";
import { db } from "@/lib/db";
import { customerInvite, emailReady, sendEmail, tourInvite, type Message } from "@/lib/email";
import { requireAdmin } from "@/lib/session";

const refresh = () => revalidatePath("/admin/people", "layout");
const idSchema = z.string().min(1).max(64);

/**
 * What the admin's page gets back for an invitation: its link, whether the app emailed it, and the message to open in
 * the admin's own email app when it didn't.
 */
export type Sent = {
  link: string;
  sent: boolean;
  /** Why the email didn't go, when email is set up. */
  problem: string | null;
  to: string;
  subject: string;
  body: string;
};

/** Adds a customer company. Its people are invited one by one. */
export async function addCompany(name: string): Promise<string | null> {
  await requireAdmin();
  const parsed = z.string().trim().min(2, "Write the company's name").max(120).safeParse(name);
  if (!parsed.success) return parsed.error.issues[0].message;
  const taken = await db.company.findFirst({
    where: { name: { equals: parsed.data, mode: "insensitive" } },
  });
  if (taken) return "There is a company with this name already";
  await db.company.create({ data: { name: parsed.data } });
  refresh();
  return null;
}

/** The address of the app as people outside see it. */
async function origin() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/$/, "");
  const all = await headers();
  const host = all.get("x-forwarded-host") ?? all.get("host") ?? "localhost:3000";
  const proto = all.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Emails the message if the server can, and says how it went. */
async function deliver(to: string, link: string, message: Message, send: boolean) {
  const problem = send && emailReady() ? await sendEmail(to, message) : null;
  const sent = send && emailReady() && problem === null;
  return {
    sent,
    answer: { link, sent, problem, to, subject: message.subject, body: message.text },
  };
}

const personSchema = z.object({
  name: z.string().trim().min(2, "Write the person's name").max(80),
  email: z.email("Write an email address").max(160),
});

// ---------- Customers ----------

const customerMessage = async (invite: { id: string; name: string; company: { name: string } }) => {
  const link = `${await origin()}/join/${invite.id}`;
  return {
    link,
    message: customerInvite({
      name: invite.name,
      company: invite.company.name,
      link,
      days: INVITE_DAYS,
    }),
  };
};

/**
 * Invites one person at a customer company, and emails them the link when email is set up. The link works once, for
 * INVITE_DAYS days.
 */
export async function invitePerson(
  companyId: string,
  name: string,
  email: string,
  send: boolean,
): Promise<Sent | { problem: string }> {
  const admin = await requireAdmin();
  const parsed = personSchema.safeParse({ name, email });
  if (!parsed.success) return { problem: parsed.error.issues[0].message };
  const address = parsed.data.email.toLowerCase();
  const known = await db.user.findUnique({ where: { email: address }, select: { id: true } });
  if (known) return { problem: "Someone with this email address has an account already" };
  const company = await db.company.findUnique({ where: { id: idSchema.parse(companyId) } });
  if (!company) return { problem: "This company isn't there any more" };
  // A new link for the same person replaces the old one.
  await db.customerInvite.updateMany({
    where: { email: address, usedAt: null },
    data: { expiresAt: new Date() },
  });
  const invite = await db.customerInvite.create({
    data: {
      id: newInviteToken(),
      companyId: company.id,
      name: parsed.data.name,
      email: address,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      createdById: admin.id,
    },
    include: { company: { select: { name: true } } },
  });
  const { link, message } = await customerMessage(invite);
  const { sent, answer } = await deliver(address, link, message, z.boolean().parse(send));
  if (sent)
    await db.customerInvite.update({ where: { id: invite.id }, data: { sentAt: new Date() } });
  refresh();
  return answer;
}

/** An open invitation again: its link and message, and emailed once more if asked. */
export async function inviteAgain(inviteId: string, send: boolean): Promise<Sent | null> {
  await requireAdmin();
  const invite = await db.customerInvite.findUnique({
    where: { id: idSchema.parse(inviteId) },
    include: { company: { select: { name: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) return null;
  const { link, message } = await customerMessage(invite);
  const { sent, answer } = await deliver(invite.email, link, message, z.boolean().parse(send));
  if (sent) {
    await db.customerInvite.update({ where: { id: invite.id }, data: { sentAt: new Date() } });
    refresh();
  }
  return answer;
}

/** Stops an invitation from working. */
export async function withdrawInvite(inviteId: string) {
  await requireAdmin();
  await db.customerInvite.updateMany({
    where: { id: idSchema.parse(inviteId), usedAt: null },
    data: { expiresAt: new Date() },
  });
  refresh();
}

/**
 * Removes a customer's access, or gives it back. Removing signs them out everywhere and stops them signing in again;
 * their progress and certificates stay. Only for customers: employees' access is managed by IT.
 */
export async function setCustomerAccess(userId: string, allowed: boolean) {
  await requireAdmin();
  const id = idSchema.parse(userId);
  const changed = await db.user.updateMany({
    where: { id, audience: "CUSTOMER" },
    data: { accessRemovedAt: z.boolean().parse(allowed) ? null : new Date() },
  });
  if (changed.count > 0 && !allowed) await db.session.deleteMany({ where: { userId: id } });
  refresh();
}

// ---------- Prospects ----------

const tourMessage = async (invite: { id: string; name: string }) => {
  const link = `${await origin()}/explore?invite=${invite.id}`;
  return { link, message: tourInvite({ name: invite.name, link, days: TOUR_DAYS }) };
};

/** Sends a prospect a personal link to the product tour, which fills in the form for them. */
export async function inviteProspect(
  name: string,
  email: string,
  company: string,
  send: boolean,
): Promise<Sent | { problem: string }> {
  const admin = await requireAdmin();
  const parsed = personSchema
    .extend({ company: z.string().trim().min(2, "Write the company's name").max(120) })
    .safeParse({ name, email, company });
  if (!parsed.success) return { problem: parsed.error.issues[0].message };
  const address = parsed.data.email.toLowerCase();
  const known = await db.user.findUnique({ where: { email: address }, select: { audience: true } });
  if (known && known.audience !== "PROSPECT") {
    return { problem: "This person has an account already, as an employee or a customer" };
  }
  await db.tourInvite.updateMany({
    where: { email: address, expiresAt: { gt: new Date() } },
    data: { expiresAt: new Date() },
  });
  const invite = await db.tourInvite.create({
    data: {
      id: newInviteToken(),
      name: parsed.data.name,
      email: address,
      companyName: parsed.data.company,
      expiresAt: new Date(Date.now() + TOUR_DAYS * 86_400_000),
      createdById: admin.id,
    },
  });
  const { link, message } = await tourMessage(invite);
  const { sent, answer } = await deliver(address, link, message, z.boolean().parse(send));
  if (sent) await db.tourInvite.update({ where: { id: invite.id }, data: { sentAt: new Date() } });
  refresh();
  return answer;
}

export async function tourInviteAgain(inviteId: string, send: boolean): Promise<Sent | null> {
  await requireAdmin();
  const invite = await db.tourInvite.findUnique({ where: { id: idSchema.parse(inviteId) } });
  if (!invite || invite.expiresAt < new Date()) return null;
  const { link, message } = await tourMessage(invite);
  const { sent, answer } = await deliver(invite.email, link, message, z.boolean().parse(send));
  if (sent) {
    await db.tourInvite.update({ where: { id: invite.id }, data: { sentAt: new Date() } });
    refresh();
  }
  return answer;
}

export async function withdrawTourInvite(inviteId: string) {
  await requireAdmin();
  await db.tourInvite.updateMany({
    where: { id: idSchema.parse(inviteId) },
    data: { expiresAt: new Date() },
  });
  refresh();
}
