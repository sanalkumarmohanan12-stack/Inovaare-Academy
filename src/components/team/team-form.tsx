"use client";

import { useMemo, useState, useTransition } from "react";
import { saveMyTeam } from "./actions";

type Manager = {
  id: string;
  name: string;
  email: string;
  designation: string | null;
  department: { name: string } | null;
};

export type TeamFormValues = {
  departmentId: string | null;
  designation: string | null;
  managerId: string | null;
  managerEmail: string | null;
  isManager: boolean;
};

const FAILED = "That didn't work. Check your connection, and try again.";
/** The choice for a manager who isn't in Elevate yet. */
const NOT_LISTED = "not-listed";

/**
 * An employee's team details: their department, designation, the manager they report to (from the list, or by email if
 * they aren't in Elevate yet), and whether they lead a team themselves.
 */
export function TeamForm({
  departments,
  managers,
  me,
  initial,
  submit,
  onSaved,
}: {
  departments: { id: string; name: string }[];
  managers: Manager[];
  /** The person filling it in: they can't be their own manager. */
  me: string;
  initial: TeamFormValues;
  submit: string;
  onSaved?: () => void;
}) {
  const [departmentId, setDepartmentId] = useState(initial.departmentId ?? "");
  const [designation, setDesignation] = useState(initial.designation ?? "");
  const [manager, setManager] = useState(
    initial.managerId ?? (initial.managerEmail ? NOT_LISTED : ""),
  );
  const [managerEmail, setManagerEmail] = useState(initial.managerEmail ?? "");
  const [isManager, setIsManager] = useState(initial.isManager);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();
  const choices = useMemo(() => managers.filter((m) => m.id !== me), [managers, me]);

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setSaved(false);
        if (!manager) {
          setError("Choose your manager, or “My manager isn't in the list”.");
          return;
        }
        start(async () => {
          try {
            const problem = await saveMyTeam({
              departmentId,
              designation,
              managerId: manager === NOT_LISTED ? null : manager,
              managerEmail: manager === NOT_LISTED ? managerEmail.trim() : null,
              isManager,
            });
            if (problem) setError(problem);
            else {
              setSaved(true);
              onSaved?.();
            }
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="font-semibold">Department</span>
          <select
            className="field"
            required
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="" disabled>
              Choose your department
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="font-semibold">Designation</span>
          <input
            className="field"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Senior Software Engineer"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
          />
        </label>
      </div>

      <label className="grid gap-1.5">
        <span className="font-semibold">Your manager</span>
        <select
          className="field"
          required
          value={manager}
          onChange={(e) => setManager(e.target.value)}
        >
          <option value="" disabled>
            Choose the manager you report to
          </option>
          {choices.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.designation || m.department
                ? ` – ${[m.designation, m.department?.name].filter(Boolean).join(", ")}`
                : ""}
            </option>
          ))}
          <option value={NOT_LISTED}>My manager isn&apos;t in the list</option>
        </select>
      </label>
      {manager === NOT_LISTED && (
        <label className="grid gap-1.5">
          <span className="font-semibold">Your manager&apos;s work email</span>
          <input
            className="field"
            type="email"
            required
            placeholder="name@inovaare.com"
            value={managerEmail}
            onChange={(e) => setManagerEmail(e.target.value)}
          />
          <span className="text-sm text-muted">
            When they join Elevate, you are on their team. An admin can also set it.
          </span>
        </label>
      )}

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-brand"
          checked={isManager}
          onChange={(e) => setIsManager(e.target.checked)}
        />
        <span>
          <strong className="block">I manage a team</strong>
          <span className="text-sm text-muted">
            People can choose you as their manager, and you see your team&apos;s trainings.
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : submit}
        </button>
        {saved && !onSaved && (
          <span role="status" className="font-semibold text-[#1d6b3a]">
            Saved ✓
          </span>
        )}
      </div>
    </form>
  );
}
