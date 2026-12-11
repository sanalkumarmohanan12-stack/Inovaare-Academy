"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emailReady, noticeEmail } from "@/lib/email";
import { firstName } from "@/lib/first-name";
import {
  countRecipients,
  describeTarget,
  endOfDay,
  sendableTrainings,
  sendNotice,
  type SendResult,
  type Target,
} from "@/lib/notifications";
import { requireAdmin } from "@/lib/session";

const id = z.string().min(1).max(64);
const schema = z
  .object({
    productId: id,
    kind: z.enum(["LAUNCH", "ASSIGNMENT"]),
    target: z.discriminatedUnion("to", [
      z.object({ to: z.literal("everyone") }),
      z.object({ to: z.literal("employees") }),
      z.object({ to: z.literal("company"), companyId: id }),
      z.object({
        to: z.literal("people"),
        userIds: z.array(id).min(1, "Choose at least one person below.").max(2000),
      }),
    ]),
    /** The due date, yyyy-mm-dd: for an assignment. */
    due: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the due date.")
      .nullable(),
    message: z.string().trim().max(600).nullable(),
  })
  .refine((n) => n.kind === "LAUNCH" || n.due !== null, {
    message: "Choose the due date.",
    path: ["due"],
  })
  .refine((n) => n.due === null || endOfDay(n.due).getTime() > Date.now(), {
    message: "The due date has passed. Choose a later one.",
    path: ["due"],
  });
export type NoticeInput = z.input<typeof schema>;

/** Checks the form, and finds its training. */
async function check(input: NoticeInput) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, problem: parsed.error.issues[0].message } as const;
  const product = (await sendableTrainings()).find((p) => p.id === parsed.data.productId);
  if (!product) return { ok: false, problem: "Choose a training that is published." } as const;
  return { ok: true, data: parsed.data, product } as const;
}

export type Check =
  | { problem: string }
  | {
      problem: null;
      people: number;
      finished: number;
      canEmail: boolean;
      subject: string;
      body: string;
    };

/** How many people the notification would go to, and the email they would get, before it is sent. */
export async function checkNotice(input: NoticeInput): Promise<Check> {
  const admin = await requireAdmin();
  const checked = await check(input);
  if (!checked.ok) return { problem: checked.problem };
  const { data, product } = checked;
  const counts = await countRecipients(product, data.target as Target);
  const email = noticeEmail({
    name: firstName(admin.name) || admin.name,
    training: product.name,
    kind: data.kind,
    dueAt: data.due ? endOfDay(data.due) : null,
    message: data.message || null,
    link: "(their personal link)",
  });
  return {
    problem: null,
    ...counts,
    canEmail: emailReady(),
    subject: email.subject,
    body: email.text,
  };
}

/** Sends the notification. */
export async function sendNotification(
  input: NoticeInput,
): Promise<{ problem: string } | ({ problem: null } & { result: SendResult })> {
  const admin = await requireAdmin();
  const checked = await check(input);
  if (!checked.ok) return { problem: checked.problem };
  const { data, product } = checked;
  const target = data.target as Target;
  const result = await sendNotice({
    product,
    kind: data.kind,
    target,
    sentTo: await describeTarget(target),
    dueAt: data.due ? endOfDay(data.due) : null,
    message: data.message || null,
    sentById: admin.id,
  });
  revalidatePath("/admin/notifications");
  return { problem: null, result };
}
