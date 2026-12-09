import type { Metadata } from "next";
import { emailReady } from "@/lib/email";
import { listProspects, listTourInvites } from "@/lib/people";
import { requireAdmin } from "@/lib/session";
import { InviteRow, ProspectInviteForm } from "../people-forms";
import { Glass, Initials, PeopleHeader, PeoplePage, Pill, dateOf } from "../tabs";

export const metadata: Metadata = { title: "Invite prospects" };

/** Everyone who toured the products, and what they looked at. */
export default async function ProspectsPage() {
  await requireAdmin();
  const [prospects, invites] = await Promise.all([listProspects(), listTourInvites()]);
  const canEmail = emailReady();
  const now = new Date();
  // Invitations still waiting for a visit. Those used, withdrawn or expired fold away: who came is in the table below.
  const waiting = invites.filter((invite) => !invite.usedAt && invite.expiresAt > now);
  const earlier = invites.filter((invite) => !waiting.includes(invite));
  const stats = [
    { label: "Invitations waiting", value: waiting.length },
    { label: "Took the tour", value: prospects.length },
    {
      label: "Happy to be contacted",
      value: prospects.filter((p) => p.mayContact).length,
    },
  ];
  return (
    <PeoplePage>
      <PeopleHeader current="/admin/people/prospects" />

      <Glass>
        <dl className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-white/15 bg-white/8 px-4 py-3">
              <dt className="text-sm text-white/75">{s.label}</dt>
              <dd className="text-3xl font-bold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5">
          <ProspectInviteForm canEmail={canEmail} />
        </div>

        {waiting.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-bold">
              Waiting for a visit{" "}
              <span className="font-normal text-white/70">({waiting.length})</span>
            </h2>
            <ul className="mt-3 grid gap-2">
              {waiting.map((invite) => (
                <InviteRow
                  key={invite.id}
                  kind="tour"
                  id={invite.id}
                  name={invite.name}
                  email={invite.email}
                  detail={[
                    invite.companyName,
                    `${invite.sentAt ? `Emailed ${dateOf(invite.sentAt)} · ` : ""}Link works until ${dateOf(invite.expiresAt)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  status="Not visited yet"
                  canEmail={canEmail}
                />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8">
          <h2 className="text-xl font-bold">
            Took the tour <span className="font-normal text-white/70">({prospects.length})</span>
          </h2>
          {prospects.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-white/30 p-10 text-center text-white/80">
              Nobody has taken the product tour yet. Send a prospect the tour above, or share the
              page <strong>/explore</strong>.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl bg-surface text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]">
              <table className="w-full min-w-[52rem] text-left">
                <thead className="text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Person</th>
                    <th className="px-4 py-3 font-semibold">Company</th>
                    <th className="px-4 py-3 font-semibold">May contact</th>
                    <th className="px-4 py-3 font-semibold">First visit</th>
                    <th className="px-4 py-3 font-semibold">Last seen</th>
                    <th className="px-4 py-3 font-semibold">Looked at</th>
                  </tr>
                </thead>
                <tbody>
                  {prospects.map((p) => (
                    <tr key={p.id} className="border-t border-line align-top">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Initials name={p.name} />
                          <div className="min-w-0">
                            <span className="block font-semibold">{p.name}</span>
                            <a
                              href={`mailto:${p.email}`}
                              className="block text-sm break-all text-accent hover:underline"
                            >
                              {p.email}
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{p.companyName ?? "–"}</td>
                      <td className="px-4 py-3">
                        <Pill tone={p.mayContact ? "done" : "plain"}>
                          {p.mayContact ? "Yes" : "No"}
                        </Pill>
                      </td>
                      <td className="px-4 py-3">{dateOf(p.createdAt)}</td>
                      <td className="px-4 py-3">{dateOf(p.lastSeen)}</td>
                      <td className="px-4 py-3">
                        {p.toured.length === 0 ? (
                          <span className="text-muted">Nothing yet</span>
                        ) : (
                          <ul className="flex flex-wrap gap-1.5">
                            {p.toured.map((t) => (
                              <li
                                key={t.name}
                                className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm text-accent"
                              >
                                {t.name} · {t.topics} {t.topics === 1 ? "topic" : "topics"}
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
        </section>

        {earlier.length > 0 && (
          <details className="mt-6 rounded-xl border border-white/15 bg-white/8 px-4 py-3">
            <summary className="cursor-pointer font-semibold">
              Earlier invitations ({earlier.length})
            </summary>
            <ul className="mt-3 grid gap-2">
              {earlier.map((invite) => (
                <InviteRow
                  key={invite.id}
                  kind="tour"
                  id={invite.id}
                  name={invite.name}
                  email={invite.email}
                  detail={[
                    invite.companyName,
                    invite.usedAt
                      ? `Came to the tour ${dateOf(invite.usedAt)}`
                      : "Withdrawn or expired",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  status={invite.usedAt ? "Visited" : "Closed"}
                  canEmail={canEmail}
                  open={false}
                />
              ))}
            </ul>
          </details>
        )}
      </Glass>
    </PeoplePage>
  );
}
