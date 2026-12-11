"use client";

import { useState, useTransition } from "react";
import { Glyph } from "@/components/admin/ui";
import { ELEVATE_DEPARTMENT } from "@/lib/roles";
import { addDepartment, removeDepartment, renameDepartment, savePerson, setAdmin } from "./actions";

const FAILED = "That didn't work. Check your connection, and try again.";

type Department = { id: string; name: string; people: number };
type Person = {
  id: string;
  name: string;
  email: string;
  departmentId: string | null;
  designation: string | null;
  managerId: string | null;
  managerEmail: string | null;
  isManager: boolean;
  teamSetAt: Date | null;
  role: string;
  reports: number;
};

/** The list of departments: add, rename and remove. */
export function Departments({ departments }: { departments: Department[] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (work: () => Promise<string | null>, after?: () => void) => {
    setError(null);
    start(async () => {
      try {
        const problem = await work();
        if (problem) setError(problem);
        else after?.();
      } catch {
        setError(FAILED);
      }
    });
  };
  return (
    <div className="rounded-2xl bg-surface p-5 text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]">
      <ul className="flex flex-wrap gap-2">
        {departments.map((d) => (
          <DepartmentChip
            key={d.id}
            department={d}
            busy={busy}
            onRename={(next) => run(() => renameDepartment(d.id, next))}
            onRemove={() => {
              const note = d.people
                ? ` ${d.people} ${d.people === 1 ? "person is" : "people are"} in it: they choose another.`
                : "";
              if (window.confirm(`Remove ${d.name}?${note}`)) run(() => removeDepartment(d.id));
            }}
          />
        ))}
      </ul>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addDepartment(name),
            () => setName(""),
          );
        }}
      >
        <input
          className="field max-w-xs"
          placeholder="New department"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-quiet gap-2" disabled={busy || name.trim().length < 2}>
          <Glyph name="plus" className="size-4.5" />
          Add department
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function DepartmentChip({
  department,
  busy,
  onRename,
  onRemove,
}: {
  department: Department;
  busy: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(department.name);
  if (editing) {
    return (
      <li>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            onRename(name);
            setEditing(false);
          }}
        >
          <input
            className="field h-9 min-h-0 w-48 py-1 text-sm"
            autoFocus
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn-quiet h-9 min-h-0 px-3 text-sm" disabled={busy}>
            Save
          </button>
        </form>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-1 rounded-full border border-line bg-canvas/50 py-1 pr-1 pl-3 text-sm">
      <span className="font-semibold">{department.name}</span>
      <span className="text-muted">· {department.people}</span>
      <button
        type="button"
        className="grid size-7 cursor-pointer place-items-center rounded-full text-muted hover:bg-brand-soft hover:text-accent"
        aria-label={`Rename ${department.name}`}
        title="Rename"
        onClick={() => setEditing(true)}
      >
        <Glyph name="pencil" className="size-3.5" />
      </button>
      {department.id !== ELEVATE_DEPARTMENT && (
        <button
          type="button"
          className="grid size-7 cursor-pointer place-items-center rounded-full text-muted hover:bg-[#fdeaea] hover:text-danger"
          aria-label={`Remove ${department.name}`}
          title="Remove"
          disabled={busy}
          onClick={onRemove}
        >
          <Glyph name="trash" className="size-3.5" />
        </button>
      )}
    </li>
  );
}

/** Every employee, with their department, designation, manager and whether they lead a team, to change. */
export function People({
  people,
  departments,
  superAdmin,
}: {
  people: Person[];
  departments: Department[];
  /** The super admin sees the Admin column, to give and take away admin access. */
  superAdmin: boolean;
}) {
  const [department, setDepartment] = useState("all");
  const [search, setSearch] = useState("");
  const shown = people.filter(
    (p) =>
      (department === "all" ||
        (department === "none" ? !p.departmentId : p.departmentId === department)) &&
      `${p.name} ${p.email} ${p.designation ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="rounded-2xl bg-surface text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]">
      <div className="flex flex-wrap gap-3 border-b border-line p-4">
        <input
          className="field max-w-xs"
          type="search"
          placeholder="Search by name, email or designation"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="field max-w-xs"
          aria-label="Department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="all">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          <option value="none">No department yet</option>
        </select>
        <p className="self-center text-sm text-muted">
          {shown.length} of {people.length}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[64rem] text-left text-sm">
          <thead className="bg-canvas/70 text-xs tracking-wide text-muted uppercase">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Person</th>
              <th className="px-4 py-2.5 font-semibold">Department</th>
              <th className="px-4 py-2.5 font-semibold">Designation</th>
              <th className="px-4 py-2.5 font-semibold">Reports to</th>
              <th className="px-4 py-2.5 font-semibold">Manager</th>
              {superAdmin && <th className="px-4 py-2.5 font-semibold">Admin</th>}
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <PersonRow
                key={p.id}
                person={p}
                departments={departments}
                people={people}
                superAdmin={superAdmin}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PersonRow({
  person,
  departments,
  people,
  superAdmin,
}: {
  person: Person;
  departments: Department[];
  people: Person[];
  superAdmin: boolean;
}) {
  const [departmentId, setDepartmentId] = useState(person.departmentId ?? "");
  const [designation, setDesignation] = useState(person.designation ?? "");
  const [managerId, setManagerId] = useState(person.managerId ?? "");
  const [isManager, setIsManager] = useState(person.isManager);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();
  // Only the super admin changes the super admin's row.
  const locked = person.role === "SUPER_ADMIN" && !superAdmin;
  const changed =
    departmentId !== (person.departmentId ?? "") ||
    designation !== (person.designation ?? "") ||
    managerId !== (person.managerId ?? "") ||
    isManager !== person.isManager;
  // Managers first, then everyone else: anyone chosen becomes a manager.
  const choices = people
    .filter((p) => p.id !== person.id)
    .sort((a, b) => Number(b.isManager) - Number(a.isManager) || a.name.localeCompare(b.name));

  return (
    <tr className="border-t border-line align-top">
      <td className="px-4 py-3">
        <p className="font-semibold">
          {person.name}
          {person.role !== "LEARNER" && (
            <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-accent">
              {person.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
            </span>
          )}
        </p>
        <p className="text-muted">{person.email}</p>
        {!person.teamSetAt && (
          <p className="mt-1 text-xs font-semibold text-[#8a4b0f]">Hasn&apos;t filled it in yet</p>
        )}
      </td>
      <td className="px-4 py-3">
        <select
          className="field h-10 min-h-0 py-1.5"
          aria-label={`Department of ${person.name}`}
          value={departmentId}
          disabled={locked}
          onChange={(e) => setDepartmentId(e.target.value)}
        >
          <option value="">–</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </td>
      <td className="px-4 py-3">
        <input
          className="field h-10 min-h-0 py-1.5"
          aria-label={`Designation of ${person.name}`}
          maxLength={80}
          value={designation}
          disabled={locked}
          onChange={(e) => setDesignation(e.target.value)}
        />
      </td>
      <td className="px-4 py-3">
        <select
          className="field h-10 min-h-0 py-1.5"
          aria-label={`Manager of ${person.name}`}
          value={managerId}
          disabled={locked}
          onChange={(e) => setManagerId(e.target.value)}
        >
          <option value="">No manager</option>
          {choices.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.isManager ? "" : " (not a manager yet)"}
            </option>
          ))}
        </select>
        {person.managerEmail && !person.managerId && (
          <p className="mt-1 text-xs text-muted">
            Named {person.managerEmail}, who isn&apos;t in Elevate yet
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={isManager}
            disabled={locked}
            onChange={(e) => setIsManager(e.target.checked)}
          />
          <span>{isManager ? "Leads a team" : "No"}</span>
        </label>
        {person.reports > 0 && (
          <p className="mt-1 text-xs text-muted">
            {person.reports} {person.reports === 1 ? "person reports" : "people report"} to them
          </p>
        )}
      </td>
      {superAdmin && (
        <td className="px-4 py-3">
          <AdminAccess person={person} />
        </td>
      )}
      <td className="px-4 py-3 text-right">
        {locked ? (
          <p className="max-w-40 text-xs text-muted">Only the super admin changes this</p>
        ) : (
          <button
            type="button"
            className="btn h-10 min-h-0 px-4"
            disabled={!changed || busy}
            onClick={() => {
              setError(null);
              setSaved(false);
              start(async () => {
                try {
                  const problem = await savePerson({
                    userId: person.id,
                    departmentId: departmentId || null,
                    designation,
                    managerId: managerId || null,
                    isManager,
                  });
                  if (problem) setError(problem);
                  else setSaved(true);
                } catch {
                  setError(FAILED);
                }
              });
            }}
          >
            {busy ? "Saving…" : "Save"}
          </button>
        )}
        {saved && !changed && (
          <p role="status" className="mt-1 text-xs font-semibold text-[#1d6b3a]">
            Saved ✓
          </p>
        )}
        {error && (
          <p role="alert" className="mt-1 max-w-48 text-xs font-semibold text-danger">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}

/** The super admin's switch for one person's admin access. Only members of Elevate, as saved, can have it. */
function AdminAccess({ person }: { person: Person }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (person.role === "SUPER_ADMIN") return <span className="text-muted">Super Admin</span>;
  const admin = person.role === "ADMIN";
  const elevate = person.departmentId === ELEVATE_DEPARTMENT;
  return (
    <div>
      <label
        className={`flex items-center gap-2 ${elevate || admin ? "cursor-pointer" : "cursor-not-allowed text-muted"}`}
        title={elevate ? undefined : "Only members of the Elevate department can be admins"}
      >
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={admin}
          disabled={busy || (!elevate && !admin)}
          onChange={(e) => {
            const on = e.target.checked;
            if (!on && !window.confirm(`Take away ${person.name}'s admin access?`)) return;
            setError(null);
            start(async () => {
              try {
                const problem = await setAdmin(person.id, on);
                if (problem) setError(problem);
              } catch {
                setError(FAILED);
              }
            });
          }}
        />
        <span>{admin ? "Admin" : elevate ? "No" : "Elevate only"}</span>
      </label>
      {error && (
        <p role="alert" className="mt-1 max-w-48 text-xs font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
