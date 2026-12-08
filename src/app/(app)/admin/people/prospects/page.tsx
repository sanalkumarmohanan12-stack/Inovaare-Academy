import type { Metadata } from "next";
import { emailReady } from "@/lib/email";
import { listProspects, listTourInvites } from "@/lib/people";
import { requireAdmin } from "@/lib/session";
import { InviteRow, ProspectInviteForm } from "../people-forms";
import { PeopleHeader, dateOf } from "../tabs";

export const metadata: Metadata = { title: "Prospects" };

/** Everyone who toured the products, and what they looked at. */
export default async function ProspectsPage() {
  await requireAdmin();
  const [prospects, invites] = await Promise.all([listProspects(), listTourInvites()]);
  const canEmail = emailReady();
  const now = new Date();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8">
      <PeopleHeader
        current="/admin/people/prospects"
        intro="Invite prospects with a personal link, or share the product tour page (/explore). Below are the people who came, with the tours they looked at. They see the trainings ticked for prospects, without assessments or certificates."
      />
      <div className="mt-6">
        <ProspectInviteForm canEmail={canEmail} />
      </div>
      {invites.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">Invited</h2>
          <ul className="mt-2 grid gap-2">
            {invites.map((invite) => (
              <InviteRow
                key={invite.id}
                kind="tour"
                id={invite.id}
                name={invite.name}
                email={invite.email}
                detail={[
                  invite.companyName,
                  invite.usedAt
                    ? `Came to the tour ${dateOf(invite.usedAt)} ✓`
                    : invite.expiresAt > now
                      ? `${invite.sentAt ? `Emailed ${dateOf(invite.sentAt)} · ` : ""}Not visited yet · link works until ${dateOf(invite.expiresAt)}`
                      : "Withdrawn or expired",
                ].join(" · ")}
                canEmail={canEmail}
                open={!invite.usedAt && invite.expiresAt > now}
              />
            ))}
          </ul>
        </section>
      )}
      {prospects.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-line p-8 text-center text-muted">
          Nobody has taken the product tour yet. Invite a prospect above, or share the link to{" "}
          <strong>/explore</strong>.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[48rem] text-left">
            <thead className="bg-canvas/60 text-sm text-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">Company</th>
                <th className="px-4 py-2.5 font-semibold">May contact</th>
                <th className="px-4 py-2.5 font-semibold">First visit</th>
                <th className="px-4 py-2.5 font-semibold">Last seen</th>
                <th className="px-4 py-2.5 font-semibold">Toured</th>
              </tr>
            </thead>
            <tbody>
              {prospects.map((p) => (
                <tr key={p.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <span className="block font-semibold">{p.name}</span>
                    <a href={`mailto:${p.email}`} className="block text-sm break-all text-brand">
                      {p.email}
                    </a>
                  </td>
                  <td className="px-4 py-3">{p.companyName ?? "–"}</td>
                  <td className="px-4 py-3">{p.mayContact ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">{dateOf(p.createdAt)}</td>
                  <td className="px-4 py-3">{dateOf(p.lastSeen)}</td>
                  <td className="px-4 py-3">
                    {p.toured.length === 0 ? (
                      <span className="text-muted">Nothing yet</span>
                    ) : (
                      <ul className="grid gap-0.5">
                        {p.toured.map((t) => (
                          <li key={t.name}>
                            {t.name}{" "}
                            <span className="text-muted">
                              · {t.topics} {t.topics === 1 ? "topic" : "topics"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
