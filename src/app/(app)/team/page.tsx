import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/profile/avatar";
import { requireLearner } from "@/lib/session";
import { leadsTeam, teamOverview } from "@/lib/teams";

export const metadata: Metadata = { title: "My team" };

const day = (date: Date) =>
  date.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

const TONE = {
  done: "bg-[#e6f6ec] text-[#1d6b3a]",
  due: "bg-brand-soft text-brand-strong",
  overdue: "bg-[#fdeaea] text-[#a3242a]",
} as const;

/**
 * A manager's team: the people who report to them and, below them, the teams of the managers in it. For each, their
 * assigned trainings: done, due or overdue.
 */
export default async function TeamPage() {
  const user = await requireLearner();
  if (!(await leadsTeam(user.id))) notFound();
  const people = await teamOverview(user.id);
  const direct = people.filter((p) => p.level === 1).length;
  const overdue = people.filter((p) => p.overdue > 0).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="text-3xl font-bold">My team</h1>
      <p className="mt-1 text-muted">
        The people who report to you, and the teams of the managers among them, with the trainings
        assigned to them.
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["In your team", direct],
          ["Everyone below you", people.length],
          ["With overdue trainings", overdue],
          ["Certificates earned", people.reduce((n, p) => n + p.certificates, 0)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-surface px-4 py-3">
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd
              className={`text-2xl font-bold ${label === "With overdue trainings" && Number(value) > 0 ? "text-danger" : ""}`}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {people.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-line p-10 text-center text-muted">
          No one has chosen you as their manager yet. When they do, they appear here.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="bg-canvas/70 text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Person</th>
                <th className="px-4 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Reports to</th>
                <th className="px-4 py-2.5 font-semibold">Assigned trainings</th>
                <th className="px-4 py-2.5 text-right font-semibold">Certificates</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={p.name} image={null} className="size-9 text-xs" />
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {p.name}
                          {p.isManager && (
                            <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-strong">
                              Manager
                            </span>
                          )}
                        </p>
                        <p className="text-muted">{p.designation ?? p.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{p.department?.name ?? "–"}</td>
                  <td className="px-4 py-3">
                    {p.level === 1 ? (
                      <span className="text-muted">You</span>
                    ) : (
                      (p.manager?.name ?? "–")
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.trainings.length === 0 ? (
                      <span className="text-muted">None assigned</span>
                    ) : (
                      <ul className="flex flex-wrap gap-1.5">
                        {p.trainings.map((t) => (
                          <li
                            key={t.name}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[t.status]}`}
                          >
                            {t.name} ·{" "}
                            {t.status === "done"
                              ? "Done ✓"
                              : t.status === "overdue"
                                ? `Overdue since ${day(t.dueAt)}`
                                : `Due ${day(t.dueAt)}`}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{p.certificates}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
