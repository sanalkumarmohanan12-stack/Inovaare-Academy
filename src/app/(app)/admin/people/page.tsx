import type { Metadata } from "next";
import Link from "next/link";
import { emailReady } from "@/lib/email";
import { listCompanies } from "@/lib/people";
import { requireAdmin } from "@/lib/session";
import { AccessButton, AddCompany, InviteForm, InviteRow } from "./people-forms";
import { Glass, Initials, PeopleHeader, PeoplePage, Pill, dateOf } from "./tabs";

export const metadata: Metadata = { title: "Invite customers" };

/** The columns of a company's row, and of the header above them. */
const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_1.5rem]";

/** Customer companies, one row each; a row opens to show its people and invitations. */
export default async function CustomersPage() {
  await requireAdmin();
  const companies = await listCompanies();
  const canEmail = emailReady();
  return (
    <PeoplePage>
      <PeopleHeader current="/admin/people" />

      <Glass>
        <ol className="grid gap-x-6 gap-y-3 rounded-xl border border-white/15 bg-white/8 px-5 py-4 text-sm sm:grid-cols-3">
          {[
            <>
              On the{" "}
              <Link href="/admin" className="font-semibold underline">
                Admin page
              </Link>
              , open a tile&apos;s <strong>⋯</strong> menu, <strong>Who sees it</strong>, and tick{" "}
              <strong>Customers</strong>.
            </>,
            <>
              <strong>Add the company</strong> below.
            </>,
            <>
              <strong>Invite its people.</strong>{" "}
              {canEmail ? "The app emails them a link" : "Send them the link"}; they choose a user
              ID and password.
            </>,
          ].map((text, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-sm font-bold text-brand-ink">
                {i + 1}
              </span>
              <p className="pt-0.5">{text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold">
            Companies <span className="font-normal text-white/70">({companies.length})</span>
          </h2>
          <AddCompany />
        </div>

        {companies.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/30 p-10 text-center text-white/80">
            No customer companies yet. Add the first one above.
          </p>
        ) : (
          <div className="mt-4 overflow-hidden rounded-xl bg-surface text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]">
            <div
              className={`${ROW} hidden bg-canvas/70 px-4 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase sm:grid`}
            >
              <span>Company</span>
              <span>People with access</span>
              <span>Waiting to join</span>
              <span>Last active</span>
              <span />
            </div>
            {companies.map((company) => {
              const active = company.users.filter((u) => !u.accessRemovedAt);
              const removed = company.users.length - active.length;
              const lastActive = active
                .map((u) => u.lastSeen)
                .filter((d): d is Date => d instanceof Date)
                .sort((a, b) => b.getTime() - a.getTime())[0];
              return (
                <details
                  key={company.id}
                  className="group border-t border-line first-of-type:border-t-0 sm:first-of-type:border-t"
                >
                  <summary
                    className={`${ROW} cursor-pointer list-none px-4 py-3 hover:bg-brand-soft/40 [&::-webkit-details-marker]:hidden`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Initials name={company.name} />
                      <span className="truncate font-semibold">{company.name}</span>
                    </span>
                    <span className="hidden sm:block">
                      {active.length}
                      {removed > 0 && (
                        <span className="text-sm text-muted"> · {removed} removed</span>
                      )}
                    </span>
                    <span className="hidden sm:block">
                      {company.invites.length > 0 ? (
                        <Pill tone="wait">{company.invites.length} waiting</Pill>
                      ) : (
                        <span className="text-muted">–</span>
                      )}
                    </span>
                    <span className="hidden text-muted sm:block">
                      {lastActive ? dateOf(lastActive) : "–"}
                    </span>
                    <svg
                      aria-hidden
                      viewBox="0 0 24 24"
                      className="size-5 justify-self-end text-muted transition-transform group-open:rotate-180"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                    <span className="col-span-full text-sm text-muted sm:hidden">
                      {active.length} with access
                      {company.invites.length > 0 && ` · ${company.invites.length} waiting`}
                    </span>
                  </summary>

                  <div className="border-t border-line bg-canvas/40 px-4 pt-3 pb-4">
                    {company.users.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[46rem] text-left text-sm">
                          <thead className="text-xs tracking-wide text-muted uppercase">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">Person</th>
                              <th className="py-2 pr-3 font-semibold">User ID</th>
                              <th className="py-2 pr-3 font-semibold">Joined</th>
                              <th className="py-2 pr-3 font-semibold">Last seen</th>
                              <th className="py-2 pr-3 text-right font-semibold">Topics</th>
                              <th className="py-2 pr-3 text-right font-semibold">Certificates</th>
                              <th className="py-2 text-right font-semibold">Access</th>
                            </tr>
                          </thead>
                          <tbody>
                            {company.users.map((user) => {
                              const off = Boolean(user.accessRemovedAt);
                              const dim = off ? "opacity-55" : "";
                              return (
                                <tr key={user.id} className="border-t border-line">
                                  <td className={`py-2 pr-3 ${dim}`}>
                                    <div className="flex items-center gap-3">
                                      <Initials name={user.name} />
                                      <div className="min-w-0">
                                        <span className="block font-semibold">{user.name}</span>
                                        <span className="block break-all text-muted">
                                          {user.email}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className={`py-2 pr-3 ${dim}`}>{user.username ?? "–"}</td>
                                  <td className={`py-2 pr-3 ${dim}`}>{dateOf(user.createdAt)}</td>
                                  <td className={`py-2 pr-3 ${dim}`}>
                                    {user.lastSeen ? dateOf(user.lastSeen) : "–"}
                                  </td>
                                  <td className={`py-2 pr-3 text-right tabular-nums ${dim}`}>
                                    {user.topics}
                                  </td>
                                  <td className={`py-2 pr-3 text-right tabular-nums ${dim}`}>
                                    {user.certificates}
                                  </td>
                                  <td className="py-2 text-right">
                                    <div className="flex items-center justify-end gap-3">
                                      {off && (
                                        <Pill tone="plain">
                                          Removed {dateOf(user.accessRemovedAt!)}
                                        </Pill>
                                      )}
                                      <AccessButton
                                        userId={user.id}
                                        name={user.name}
                                        removed={off}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {company.invites.length > 0 && (
                      <>
                        <h3 className="mt-4 text-xs font-semibold tracking-wide text-muted uppercase">
                          Invited, not joined yet
                        </h3>
                        <ul className="mt-2 grid gap-2">
                          {company.invites.map((invite) => (
                            <InviteRow
                              key={invite.id}
                              kind="customer"
                              id={invite.id}
                              name={invite.name}
                              email={invite.email}
                              detail={`${invite.sentAt ? `Emailed ${dateOf(invite.sentAt)} · ` : ""}Link works until ${dateOf(invite.expiresAt)}`}
                              status="Waiting"
                              canEmail={canEmail}
                            />
                          ))}
                        </ul>
                      </>
                    )}

                    {company.users.length === 0 && company.invites.length === 0 && (
                      <p className="text-sm text-muted">
                        Nobody from {company.name} has been invited yet.
                      </p>
                    )}

                    <InviteForm
                      companyId={company.id}
                      companyName={company.name}
                      canEmail={canEmail}
                    />
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </Glass>
    </PeoplePage>
  );
}
