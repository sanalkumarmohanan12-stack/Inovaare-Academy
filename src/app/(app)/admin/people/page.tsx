import type { Metadata } from "next";
import Link from "next/link";
import { emailReady } from "@/lib/email";
import { listCompanies } from "@/lib/people";
import { requireAdmin } from "@/lib/session";
import { AddCompany, InviteForm, InviteRow } from "./people-forms";
import { PeopleHeader, dateOf } from "./tabs";

export const metadata: Metadata = { title: "People" };

/** Customer companies, their people and their invitations. */
export default async function CustomersPage() {
  await requireAdmin();
  const companies = await listCompanies();
  const canEmail = emailReady();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8">
      <PeopleHeader
        current="/admin/people"
        intro="Customers see the trainings ticked for customers on the Admin page, with assessments and certificates. Add a company, then invite its people with a link."
      />
      <ol className="mt-6 grid gap-3 sm:grid-cols-2">
        <li className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">
            1
          </span>
          <p>
            <strong className="block">Choose the trainings</strong>
            On the{" "}
            <Link href="/admin" className="font-semibold text-brand hover:underline">
              Admin page
            </Link>
            , open a tile&apos;s <strong>⋯</strong> menu, choose <strong>Who sees it</strong> and
            tick <strong>Customers</strong>.
          </p>
        </li>
        <li className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">
            2
          </span>
          <p>
            <strong className="block">Invite the people</strong>
            Add their company below, then <strong>Invite someone</strong>.{" "}
            {canEmail
              ? "The app emails them a link"
              : "Copy the link, or open it in Outlook, and send it to them"}
            : they choose a user ID and password, and they&apos;re in.
          </p>
        </li>
      </ol>
      <div className="mt-5">
        <AddCompany />
      </div>
      {companies.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-line p-8 text-center text-muted">
          No customer companies yet.
        </p>
      ) : (
        <ul className="mt-6 grid gap-5">
          {companies.map((company) => (
            <li key={company.id} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-bold">{company.name}</h2>
                <p className="text-sm text-muted">
                  {company.users.length} {company.users.length === 1 ? "person" : "people"}
                  {company.invites.length > 0 && ` · ${company.invites.length} invited`}
                </p>
              </div>

              {company.users.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-left">
                    <thead className="text-sm text-muted">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Name</th>
                        <th className="py-2 pr-3 font-semibold">User ID</th>
                        <th className="py-2 pr-3 font-semibold">Joined</th>
                        <th className="py-2 pr-3 font-semibold">Last seen</th>
                        <th className="py-2 pr-3 text-right font-semibold">Topics done</th>
                        <th className="py-2 text-right font-semibold">Certificates</th>
                      </tr>
                    </thead>
                    <tbody>
                      {company.users.map((user) => (
                        <tr key={user.id} className="border-t border-line">
                          <td className="py-2.5 pr-3">
                            <span className="block font-semibold">{user.name}</span>
                            <span className="block text-sm break-all text-muted">{user.email}</span>
                          </td>
                          <td className="py-2.5 pr-3">{user.username ?? "–"}</td>
                          <td className="py-2.5 pr-3">{dateOf(user.createdAt)}</td>
                          <td className="py-2.5 pr-3">
                            {user.lastSeen ? dateOf(user.lastSeen) : "–"}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">{user.topics}</td>
                          <td className="py-2.5 text-right tabular-nums">{user.certificates}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {company.invites.length > 0 && (
                <>
                  <h3 className="mt-5 text-sm font-semibold tracking-wide text-muted uppercase">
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
                        canEmail={canEmail}
                      />
                    ))}
                  </ul>
                </>
              )}

              <InviteForm companyId={company.id} companyName={company.name} canEmail={canEmail} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
