import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { firstName } from "@/lib/first-name";
import { requireUser } from "@/lib/session";
import { listDepartments, listManagers, teamDetailsOf } from "@/lib/teams";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "About your role" };

/**
 * After an employee's first sign-in: their department, designation and manager, so that their manager sees their
 * trainings. They can change it later on their profile.
 */
export default async function SetupPage() {
  const user = await requireUser();
  if (user.audience !== "EMPLOYEE") redirect("/welcome");
  const [departments, managers, details] = await Promise.all([
    listDepartments(),
    listManagers(),
    teamDetailsOf(user.id),
  ]);
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <div className="rounded-2xl bg-surface p-6 shadow-[0_12px_32px_rgb(7_19_56/0.12)] ring-1 ring-line sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">
          Welcome{firstName(user.name) ? `, ${firstName(user.name)}` : ""}! Tell us about your role
        </h1>
        <p className="mt-2 text-muted">
          This puts you in your team: your manager sees the trainings assigned to you, and how far
          you are. You can change it later on your profile.
        </p>
        <div className="mt-6">
          <SetupForm
            departments={departments}
            managers={managers}
            me={user.id}
            initial={{ ...details, isManager: details.isManager }}
          />
        </div>
      </div>
    </div>
  );
}
