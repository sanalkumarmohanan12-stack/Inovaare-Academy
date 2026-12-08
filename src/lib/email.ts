import "server-only";
import nodemailer from "nodemailer";
import { PRODUCT_NAME } from "./brand";

// Email from the app: invitations for customers and prospects. It goes through any SMTP server, such as Microsoft 365,
// Google Workspace, Azure Communication Services or SendGrid, with the settings in the server's .env. Without them,
// the admin copies the link or opens it in their own email app instead.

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
    await transporter().sendMail({ from: process.env.EMAIL_FROM, to, ...message });
    return null;
  } catch (error) {
    console.error("The email couldn't be sent:", error);
    return "The email couldn't be sent. Check the email settings on the server, or copy the link instead.";
  }
}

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
    `– ${PRODUCT_NAME}`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#eef2fb;font-family:Segoe UI,Arial,sans-serif;color:#14203d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1d46c4;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:700">${escape(PRODUCT_NAME)}</td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 16px;font-size:17px;font-weight:600">${escape(hello)}</p>
${lines.map((l) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55">${escape(l)}</p>`).join("")}
<p style="margin:24px 0"><a href="${escape(link)}" style="display:inline-block;background:#1d46c4;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:12px 22px;border-radius:10px">${escape(button)}</a></p>
<p style="margin:0 0 6px;font-size:14px;color:#5b6785">${escape(after)}</p>
<p style="margin:0;font-size:13px;color:#5b6785;word-break:break-all">${escape(link)}</p>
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
