import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import { PRODUCT, PRODUCT_NAME } from "./brand";

// Email from the app: invitations for customers and prospects, and notifications about trainings (notifications.ts).
// It goes through any SMTP server, such as Microsoft 365, Google Workspace, Azure Communication Services or SendGrid,
// with the settings in the server's .env. Without them, the admin copies the link or opens it in their own email app
// instead, and notifications only go under the bell.

/** Set up: a server and a sender, and the password too when it signs in with a user. */
export const emailReady = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.EMAIL_FROM &&
    (!process.env.SMTP_USER || process.env.SMTP_PASSWORD),
  );

let transport: nodemailer.Transporter | null = null;
function transporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // Port 465 talks TLS from the start; 587 and 25 switch to it.
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" }
      : undefined,
  });
  return transport;
}

export type Message = { subject: string; text: string; html: string };

/** Sends one email. Returns a problem for the admin, or null when it is on its way. */
export async function sendEmail(to: string, message: Message): Promise<string | null> {
  if (!emailReady()) return "Email isn't set up on the server yet.";
  try {
    await transporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      ...message,
      // The signature's logo goes inside the email, so it shows without downloading pictures from the web.
      attachments: [{ filename: "elevate.png", path: SIGNATURE_FILE, cid: SIGNATURE_CID }],
    });
    return null;
  } catch (error) {
    console.error("The email couldn't be sent:", error);
    return "The email couldn't be sent. Check the email settings on the server, or copy the link instead.";
  }
}

/** The signature: Elevate's logo, the twins and the name (made from twins-logo.tsx), at three times its size. */
const SIGNATURE_FILE = path.join(process.cwd(), "public", "email", "elevate-signature.png");
export const SIGNATURE_CID = "elevate-signature";

/** The signature's logo as base64, for an email that is sent by hand instead (see notifications.ts). */
export const signaturePng = () => readFileSync(SIGNATURE_FILE).toString("base64");

/** The part of an email inside its card, from the greeting to the signature: to paste into a new Outlook message. */
export const contentOf = (html: string) =>
  html.slice(html.indexOf("<!--content-->") + 14, html.indexOf("<!--/content-->")).trim();

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A plain, friendly email with one button. Inline styles, because email apps ignore stylesheets. */
function layout({
  hello,
  lines,
  button,
  link,
  after,
}: {
  hello: string;
  lines: string[];
  button: string;
  link: string;
  after: string;
}): Pick<Message, "text" | "html"> {
  const text = [
    hello,
    "",
    ...lines,
    "",
    `${button}: ${link}`,
    "",
    after,
    "",
    "--",
    `The ${PRODUCT} team`,
    "Inovaare",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#eef2fb;font-family:Segoe UI,Arial,sans-serif;color:#14203d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1d46c4;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:700">${escape(PRODUCT_NAME)}</td></tr>
<tr><td style="padding:28px">
<!--content-->
<p style="margin:0 0 16px;font-size:17px;font-weight:600">${escape(hello)}</p>
${lines.map((l) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55">${escape(l)}</p>`).join("")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;border-collapse:separate"><tr><td align="center" bgcolor="#1d46c4" style="background-color:#1d46c4;border-radius:10px;padding:12px 24px;mso-padding-alt:12px 24px"><a href="${escape(link)}" target="_blank" style="display:inline-block;color:#ffffff;text-decoration:none;font-family:Segoe UI,Arial,sans-serif;font-weight:600;font-size:16px;line-height:20px"><span style="color:#ffffff">${escape(button)}</span></a></td></tr></table>
<p style="margin:0 0 6px;font-size:14px;color:#5b6785">${escape(after)}</p>
<p style="margin:0;font-size:13px;color:#5b6785;word-break:break-all">${escape(link)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid #e1e7f5;padding-top:18px;width:100%"><tr><td>
<img src="cid:${SIGNATURE_CID}" width="180" height="60" alt="${escape(PRODUCT)}" style="display:block;border:0;width:180px;height:60px">
<p style="margin:8px 0 0;font-size:14px;color:#14203d;font-weight:600">The ${escape(PRODUCT)} team</p>
<p style="margin:2px 0 0;font-size:13px;color:#5b6785">Inovaare</p>
</td></tr></table>
<!--/content-->
</td></tr></table></td></tr></table></body></html>`;
  return { text, html };
}

/** For someone at a customer company: make your account. */
export function customerInvite(i: {
  name: string;
  company: string;
  link: string;
  days: number;
}): Message {
  return {
    subject: `Your invitation to ${PRODUCT_NAME}`,
    ...layout({
      hello: `Hello ${i.name},`,
      lines: [
        `${i.company} uses Inovaare, and you're invited to ${PRODUCT_NAME}, where you learn the products step by step, at your own pace, and get certificates.`,
        "Open the link to choose your user ID and password.",
      ],
      button: "Create my account",
      link: i.link,
      after: `The link works once, for ${i.days} days. If the button doesn't work, copy this address into your browser:`,
    }),
  };
}

/** For a prospect: take the product tour. */
export function tourInvite(i: { name: string; link: string; days: number }): Message {
  return {
    subject: "Take a guided tour of Inovaare's products",
    ...layout({
      hello: `Hello ${i.name},`,
      lines: [
        "Here is your personal link to Inovaare's product tour: short videos and click-throughs of the real screens, at your own pace.",
        "No password is needed. Your details are already filled in.",
      ],
      button: "Start the tour",
      link: i.link,
      after: `The link works for ${i.days} days. If the button doesn't work, copy this address into your browser:`,
    }),
  };
}

/** A notification from the Elevate team about a training: it is out, or it is assigned with a due date. */
export function noticeEmail(i: {
  name: string;
  training: string;
  kind: "LAUNCH" | "ASSIGNMENT";
  dueAt: Date | null;
  message: string | null;
  link: string;
}): Message {
  const due = i.dueAt
    ? i.dueAt.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })
    : null;
  const assigned = i.kind === "ASSIGNMENT";
  return {
    subject: assigned
      ? `Please complete ${i.training}${due ? ` by ${due}` : ""}`
      : `New in ${PRODUCT_NAME}: ${i.training}`,
    ...layout({
      hello: `Hello ${i.name},`,
      lines: [
        assigned
          ? `You have a training to complete in ${PRODUCT_NAME}: ${i.training}.${due ? ` Please complete it by ${due}.` : ""}`
          : `A new training is ready for you in ${PRODUCT_NAME}: ${i.training}.`,
        ...(i.message ? [i.message] : []),
        "Learn at your own pace, and come back to any topic whenever you need it.",
      ],
      button: "Start training",
      link: i.link,
      after:
        "The link takes you straight to the training; sign in first if you are asked to. If the button doesn't work, copy this address into your browser:",
    }),
  };
}
