import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import type { Audience } from "@/generated/prisma/enums";
import { auth } from "./auth";
import { usesCompanySso } from "./company-sso";
import { db } from "./db";

// Accounts that the app makes itself: prospects, who only fill in a short form, and customers, who come with an
// invitation. Everyone signs in through better-auth, so sessions, signing out and the rest work as for employees.

/** How long an invitation link works. */
export const INVITE_DAYS = 14;
/** How long a prospect's personal tour link works. It can be used again in that time. */
export const TOUR_DAYS = 30;

/** A prospect's personal tour link that still works. */
export async function getTourInvite(token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const invite = await db.tourInvite.findUnique({ where: { id: token } });
  return invite && invite.expiresAt > new Date() ? invite : null;
}

/**
 * A prospect's password. They never see it: the form signs them in. It comes from the server's secret, so nobody can
 * work it out, and a prospect who fills in the form again gets back to the tour they started.
 */
async function prospectPassword(email: string) {
  const { secret } = await auth.$context;
  return createHmac("sha256", secret).update(`prospect:${email}`).digest("base64url");
}

async function createAccount(data: {
  name: string;
  email: string;
  password: string;
  audience: Audience;
  username?: string;
  companyId?: string;
  companyName?: string;
  mayContact?: boolean;
}) {
  const context = await auth.$context;
  const id = context.generateId({ model: "user" }) || randomBytes(16).toString("hex");
  const { password, ...person } = data;
  await db.user.create({
    data: {
      id,
      ...person,
      accounts: {
        create: {
          id: context.generateId({ model: "account" }) || randomBytes(16).toString("hex"),
          accountId: id,
          providerId: "credential",
          password: await context.password.hash(password),
        },
      },
    },
  });
}

/** Signs in on this browser. The session cookie is set by better-auth's Next.js plugin. */
const signIn = async (email: string, password: string) =>
  auth.api.signInEmail({ body: { email, password }, headers: await headers() });

/** Starts or continues a prospect's tour. Returns a problem, or null when they are signed in. */
export async function startTour(form: {
  name: string;
  email: string;
  company: string;
  mayContact: boolean;
  /** The personal link they came with, if any. */
  invite?: string;
}): Promise<string | null> {
  const email = form.email.trim().toLowerCase();
  if (usesCompanySso(email)) return "Your company has its own sign-in. Sign in instead.";
  const known = await db.user.findUnique({ where: { email }, select: { audience: true } });
  if (known && known.audience !== "PROSPECT") {
    return "This email address already has an account. Sign in instead.";
  }
  const password = await prospectPassword(email);
  if (known) {
    await db.user.update({
      where: { email },
      // A later visit with the box left empty doesn't take back what they agreed to before.
      data: {
        name: form.name,
        companyName: form.company,
        ...(form.mayContact && { mayContact: true }),
      },
    });
  } else {
    await createAccount({
      name: form.name,
      email,
      password,
      audience: "PROSPECT",
      companyName: form.company,
      mayContact: form.mayContact,
    });
  }
  // The admin sees that the invited prospect has come.
  if (form.invite) {
    await db.tourInvite.updateMany({
      where: { id: form.invite, usedAt: null },
      data: { usedAt: new Date() },
    });
  }
  try {
    await signIn(email, password);
  } catch (error) {
    // Company addresses must use the company's sign-in, so a password can't be used for them.
    const message = (error as { body?: { message?: string } }).body?.message;
    return message ?? "We couldn't start the tour. Please try again.";
  }
  return null;
}

/** An invitation that can still be used, with its company. */
export async function getInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const invite = await db.customerInvite.findUnique({
    where: { id: token },
    include: { company: { select: { name: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) return null;
  return invite;
}

/** Makes an invitation link's secret part. */
export const newInviteToken = () => randomBytes(24).toString("base64url");

/** The person at the customer company makes their account from the invitation, and is signed in. */
export async function acceptInvite(
  token: string,
  form: { username: string; password: string },
): Promise<string | null> {
  const invite = await getInvite(token);
  if (!invite) return "This invitation has been used or has expired. Ask Inovaare for a new one.";
  const email = invite.email.toLowerCase();
  if (usesCompanySso(email)) return "Your company has its own sign-in. Sign in instead.";
  const username = form.username.trim().toLowerCase();
  const [byEmail, byName] = await Promise.all([
    db.user.findUnique({ where: { email }, select: { id: true } }),
    db.user.findUnique({ where: { username }, select: { id: true } }),
  ]);
  if (byEmail) return "This email address already has an account. Sign in instead.";
  if (byName) return "That user ID is taken. Try another.";
  // Taken first, so that the same link can't make two accounts.
  const { count } = await db.customerInvite.updateMany({
    where: { id: token, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (!count) return "This invitation has been used already.";
  await createAccount({
    name: invite.name,
    email,
    username,
    password: form.password,
    audience: "CUSTOMER",
    companyId: invite.companyId,
  });
  try {
    await signIn(email, form.password);
  } catch {
    return "Your account is ready. Sign in with your user ID and password.";
  }
  return null;
}
