"use client";

import { useEffect, useRef, useState } from "react";
import { seeNotices } from "./actions";

type Item = {
  id: string;
  unread: boolean;
  createdAt: Date;
  kind: "LAUNCH" | "ASSIGNMENT";
  training: string;
  message: string | null;
  dueAt: Date | null;
};

/** A notification sent to people in the manager's team. */
type TeamItem = Omit<Item, "unread"> & {
  unread: boolean;
  /** Who in the team got it. */
  people: string[];
  /** For an assignment: how many of them have completed it. */
  finished: number | null;
};

/** "Divya", "Divya and Rahul", "Divya, Rahul and 3 more". */
function namesOf(people: string[]) {
  const first = people.map((p) => p.split(" ")[0]);
  if (first.length <= 2) return first.join(" and ");
  return `${first.slice(0, 2).join(", ")} and ${first.length - 2} more`;
}

const day = (date: Date) =>
  date.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

/** How long until a due date, in words: "due in 3 days", "due today", "2 days overdue". */
function dueIn(dueAt: Date) {
  const days = Math.ceil((dueAt.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { text: `${-days} ${days === -1 ? "day" : "days"} overdue`, late: true };
  if (days === 0) return { text: "due today", late: true };
  return { text: `due in ${days} ${days === 1 ? "day" : "days"}`, late: days <= 3 };
}

/**
 * The bell and its list. A red dot with a number shows what hasn't been seen; opening the list marks it seen. Each
 * notification opens its training through its personal link, which records that it was opened.
 */
export function BellMenu({
  unread,
  items,
  team,
}: {
  unread: number;
  items: Item[];
  /** For a manager: the notifications sent to their team. */
  team: { unread: number; items: TeamItem[] } | null;
}) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const [tab, setTab] = useState<"mine" | "team">("mine");
  const box = useRef<HTMLDivElement>(null);
  const teamUnread = team?.unread ?? 0;
  const count = seen ? 0 : unread + teamUnread;

  // Closes when clicking elsewhere, or with Escape.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={count > 0 ? `Notifications, ${count} new` : "Notifications"}
        aria-expanded={open}
        title="Notifications"
        className="relative grid size-9 cursor-pointer place-items-center rounded-full text-white transition-colors hover:bg-white/12"
        onClick={() => {
          setOpen((o) => !o);
          if (!open && !seen && unread === 0 && teamUnread > 0) setTab("team");
          if (!seen && unread + teamUnread > 0) {
            setSeen(true);
            void seeNotices().catch(() => {});
          }
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 21h4" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-danger-strong px-1 text-[0.65rem] leading-4.5 font-bold text-white ring-2 ring-navy">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-surface text-ink shadow-[0_18px_40px_rgb(5_13_33/0.35)] ring-1 ring-line">
          <div className="flex items-center gap-1 border-b border-line px-4 py-2">
            <p className="mr-auto py-1 font-bold">Notifications</p>
            {team && (
              <div role="tablist" aria-label="Whose notifications" className="flex gap-1">
                {(
                  [
                    ["mine", "For you", unread],
                    ["team", "Your team", teamUnread],
                  ] as const
                ).map(([key, label, n]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-sm font-semibold ${
                      tab === key ? "bg-brand text-white" : "text-muted hover:bg-brand-soft"
                    }`}
                  >
                    {label}
                    {n > 0 && !seen && <span className="ml-1 tabular-nums">({n})</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          {team && tab === "team" ? (
            <TeamList items={team.items} seen={seen} />
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted">
              Nothing yet. When a training is assigned to you, it shows here.
            </p>
          ) : (
            <ul className="max-h-[70vh] overflow-y-auto">
              {items.map((item) => {
                const due = item.kind === "ASSIGNMENT" && item.dueAt ? dueIn(item.dueAt) : null;
                return (
                  <li key={item.id} className="border-b border-line last:border-b-0">
                    {/* The personal link: it records the opening, then goes to the training. */}
                    <a
                      href={`/go/${item.id}`}
                      className={`flex gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/50 ${item.unread && !seen ? "bg-brand-soft/30" : ""}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${item.kind === "ASSIGNMENT" ? "bg-[#fdf1e6] text-[#8a4b0f]" : "bg-brand-soft text-accent"}`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="size-5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          {item.kind === "ASSIGNMENT" ? (
                            <path d="M4 5.5h16V20H4zM4 10h16M8.5 3v4M15.5 3v4M8.5 14.5l2.5 2.5 4.5-4.5" />
                          ) : (
                            <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" />
                          )}
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm">
                          {item.kind === "ASSIGNMENT" ? "Complete " : "New training: "}
                          <strong>{item.training}</strong>
                          {item.kind === "ASSIGNMENT" && item.dueAt ? ` by ${day(item.dueAt)}` : ""}
                        </span>
                        {item.message && (
                          <span className="mt-0.5 line-clamp-2 block text-sm text-muted">
                            {item.message}
                          </span>
                        )}
                        <span className="mt-1 flex gap-2 text-xs text-muted">
                          {due && (
                            <span
                              className={`font-semibold ${due.late ? "text-danger" : "text-accent"}`}
                            >
                              {due.text}
                            </span>
                          )}
                          <span>{day(item.createdAt)}</span>
                        </span>
                      </span>
                      {item.unread && !seen && (
                        <span
                          aria-label="New"
                          className="mt-2 ml-auto size-2 shrink-0 rounded-full bg-danger-strong"
                        />
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The notifications sent to a manager's team. Each opens the team dashboard: the people's own links would record
 * that they opened the training themselves.
 */
function TeamList({ items, seen }: { items: TeamItem[]; seen: boolean }) {
  if (items.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-muted">
        Nothing yet. When a training is assigned to someone in your team, it shows here.
      </p>
    );
  }
  return (
    <ul className="max-h-[70vh] overflow-y-auto">
      {items.map((item) => {
        const due = item.kind === "ASSIGNMENT" && item.dueAt ? dueIn(item.dueAt) : null;
        const allDone = item.finished !== null && item.finished >= item.people.length;
        return (
          <li key={item.id} className="border-b border-line last:border-b-0">
            <a
              href="/dashboard/team"
              className={`flex gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/50 ${item.unread && !seen ? "bg-brand-soft/30" : ""}`}
            >
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-[#eef0fb] text-[#3a3f9a]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 7.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3.5 20a5.5 5.5 0 0 1 11 0M16 5a3 3 0 0 1 0 5.5M17.5 14a5 5 0 0 1 3 6" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm">
                  <strong>{namesOf(item.people)}</strong>
                  {item.kind === "ASSIGNMENT" ? " must complete " : " heard about "}
                  <strong>{item.training}</strong>
                  {item.kind === "ASSIGNMENT" && item.dueAt ? ` by ${day(item.dueAt)}` : ""}
                </span>
                {item.message && (
                  <span className="mt-0.5 line-clamp-2 block text-sm text-muted">
                    {item.message}
                  </span>
                )}
                <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted">
                  {item.finished !== null && (
                    <span className={`font-semibold ${allDone ? "text-[#1d6b3a]" : "text-ink"}`}>
                      {item.finished} of {item.people.length} completed
                    </span>
                  )}
                  {due && !allDone && (
                    <span className={`font-semibold ${due.late ? "text-danger" : "text-accent"}`}>
                      {due.text}
                    </span>
                  )}
                  <span>{day(item.createdAt)}</span>
                </span>
              </span>
              {item.unread && !seen && (
                <span
                  aria-label="New"
                  className="mt-2 ml-auto size-2 shrink-0 rounded-full bg-danger-strong"
                />
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
