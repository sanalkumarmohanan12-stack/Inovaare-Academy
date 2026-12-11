import type { Metadata } from "next";
import Link from "next/link";
import { Glyph } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { emailReady } from "@/lib/email";
import { choosablePeople, listNotices, sendableTrainings } from "@/lib/notifications";
import { requireAdmin } from "@/lib/session";
import { Glass, PeoplePage, Pill, dateOf } from "../people/tabs";
import { NoticeForm } from "./notice-form";

export const metadata: Metadata = { title: "Notifications" };

/**
 * The Elevate team tells people about a training: that it is out, or that they have to complete it by a date. Below
 * the form, the notifications sent so far, with how far their people have got.
 */
export default async function NotificationsPage() {
  await requireAdmin();
  const [trainings, companies, people, notices] = await Promise.all([
    sendableTrainings(),
    db.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    choosablePeople(),
    listNotices(),
  ]);

  return (
    <PeoplePage>
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent"
      >
        <Glyph name="back" className="size-4.5" />
        All trainings
      </Link>
      <h1 className="text-2xl font-bold">Notifications</h1>
      <p className="mt-1 text-muted">
        Tell people about a new training, or assign one with a due date. Each person gets an email
        with their own link to the training{emailReady() ? "" : " (once email is set up)"}, and a
        notification under the bell in Elevate.
      </p>

      <Glass>
        <h2 className="mb-4 text-xl font-bold">Send a notification</h2>
        <NoticeForm trainings={trainings} companies={companies} people={people} />
      </Glass>

      <Glass>
        <h2 className="text-xl font-bold">
          Sent <span className="font-normal text-white/70">({notices.length})</span>
        </h2>
        {notices.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/30 p-10 text-center text-white/80">
            Nothing sent yet.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {notices.map((n) => {
              return (
                <li
                  key={n.id}
                  className="rounded-xl bg-surface px-5 py-4 text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <strong className="text-lg">{n.training}</strong>
                    {n.kind === "ASSIGNMENT" ? (
                      <Pill tone={n.late ? "wait" : "plain"}>
                        Assigned · due {n.dueAt ? dateOf(n.dueAt) : "–"}
                      </Pill>
                    ) : (
                      <Pill tone="plain">New training</Pill>
                    )}
                    <span className="text-sm text-muted">
                      {n.sentTo} · {dateOf(n.createdAt)}
                      {n.sentBy ? ` · by ${n.sentBy}` : ""}
                    </span>
                  </div>
                  {n.message && <p className="mt-1.5 text-sm text-muted">“{n.message}”</p>}
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                    {[
                      ["People", n.people],
                      ["Emailed", n.emailed],
                      ["Opened the link", n.opened],
                      ["Finished", n.finished],
                      ...(n.kind === "ASSIGNMENT" ? [["Overdue", n.overdue] as const] : []),
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className={`rounded-lg px-3 py-2 ${
                          label === "Overdue" && Number(value) > 0
                            ? "bg-[#fdf1e6] text-[#8a4b0f]"
                            : label === "Finished" && Number(value) > 0
                              ? "bg-[#e6f6ec] text-[#1d6b3a]"
                              : "bg-canvas/60"
                        }`}
                      >
                        <dt className="text-xs font-semibold opacity-80">{label}</dt>
                        <dd className="text-lg font-bold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </Glass>
    </PeoplePage>
  );
}
