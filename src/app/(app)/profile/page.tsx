import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/profile/avatar";
import {
  DevicesCard,
  NameCard,
  PasswordCard,
  PictureCard,
} from "@/components/profile/profile-forms";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/session";
import { listDepartments, listManagers, teamDetailsOf } from "@/lib/teams";
import { TeamForm } from "@/components/team/team-form";

export const metadata: Metadata = { title: "Profile" };

const ROLES: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  LEARNER: "Learner",
};

/** The signed-in person's own account: picture, name, password and devices. */
export default async function ProfilePage() {
  const user = await requireLearner();
  const employee = user.audience === "EMPLOYEE";
  const [team, departments, managers] = employee
    ? await Promise.all([teamDetailsOf(user.id), listDepartments(), listManagers()])
    : [null, [], []];
  const [account, password, others, certificates, started] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        name: true,
        email: true,
        username: true,
        image: true,
        role: true,
        audience: true,
        company: { select: { name: true } },
        createdAt: true,
      },
    }),
    db.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true },
    }),
    db.session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
    db.certificate.count({ where: { userId: user.id } }),
    db.enrollment.count({ where: { userId: user.id } }),
  ]);
  const since = account.createdAt.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-linear-to-r from-brand to-[#2b62dc] p-6 text-white shadow-lg">
        <Avatar
          name={account.name}
          image={account.image}
          className="size-20 text-2xl ring-4 ring-white/40"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold wrap-break-word">{account.name}</h1>
          <p className="mt-1 break-all text-white/85">
            {account.username ? `${account.username} · ` : ""}
            {account.email}
          </p>
          <p className="mt-2 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-white/20 px-3 py-0.5 font-semibold">
              {account.audience === "CUSTOMER"
                ? `Customer${account.company ? ` · ${account.company.name}` : ""}`
                : (ROLES[account.role] ?? account.role)}
            </span>
            <span className="rounded-full bg-white/20 px-3 py-0.5">Member since {since}</span>
            {!password && (
              <span className="rounded-full bg-white/20 px-3 py-0.5">Company sign-in</span>
            )}
          </p>
        </div>
        <div className="flex gap-6 text-center">
          <Link href="/dashboard" className="rounded-lg px-2 py-1 hover:bg-white/10">
            <span className="block text-3xl font-bold">{started}</span>
            <span className="text-sm text-white/85">Courses started</span>
          </Link>
          <Link href="/dashboard" className="rounded-lg px-2 py-1 hover:bg-white/10">
            <span className="block text-3xl font-bold">{certificates}</span>
            <span className="text-sm text-white/85">Certificates</span>
          </Link>
        </div>
      </div>

      {team && (
        <section className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-bold">Your team</h2>
          <p className="mt-1 mb-5 text-muted">
            Your department, designation and manager. Your manager, and their manager, see the
            trainings assigned to you.
            {team.managerEmail && !team.managerId && (
              <>
                {" "}
                <strong>{team.managerEmail}</strong> isn&apos;t in Elevate yet: you join their team
                when they do.
              </>
            )}
          </p>
          <TeamForm
            departments={departments}
            managers={managers}
            me={user.id}
            initial={team}
            submit="Save"
          />
        </section>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <PictureCard name={account.name} image={account.image} />
        <NameCard name={account.name} />
        {password ? (
          <PasswordCard />
        ) : (
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold">Password</h2>
            <p className="mt-2 text-muted">
              You sign in with your company account, so your password is changed with your
              company&apos;s IT team, not here.
            </p>
          </section>
        )}
        <div className="grid content-start gap-6">
          <DevicesCard others={Math.max(0, others - 1)} />
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold">Email and user ID</h2>
            <p className="mt-2 text-muted">
              To change your email address or user ID, ask an admin. They are how you sign in, so
              they aren&apos;t changed here.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
