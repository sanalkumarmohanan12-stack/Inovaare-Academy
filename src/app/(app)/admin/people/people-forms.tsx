"use client";

import { useState, useTransition } from "react";
import { Glyph } from "@/components/admin/ui";
import { Initials, Pill } from "./tabs";
import {
  addCompany,
  inviteAgain,
  invitePerson,
  inviteProspect,
  setCustomerAccess,
  tourInviteAgain,
  withdrawInvite,
  withdrawTourInvite,
  type Sent,
} from "./actions";

const FAILED = "That didn't work. Check your connection, and try again.";

/** Customer invitations work once, for 14 days; tour links can be used again for 30. */
type Kind = "customer" | "tour";
const LINK_NOTE: Record<Kind, string> = {
  customer: "The link works once, for 14 days.",
  tour: "The link works for 30 days.",
};

export function AddCompany() {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <form
      className="flex w-full flex-wrap items-start gap-2 sm:w-auto"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          try {
            const problem = await addCompany(name);
            if (problem) setError(problem);
            else setName("");
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <label className="min-w-0 flex-1 sm:w-80 sm:flex-none">
        <span className="sr-only">Name of the new customer company</span>
        <input
          className="field"
          required
          maxLength={120}
          placeholder="New company, e.g. Sunrise Health Plan"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button className="btn-quiet gap-2" disabled={busy || name.trim().length < 2}>
        <Glyph name="plus" className="size-4.5" />
        {busy ? "Adding…" : "Add company"}
      </button>
      {error && (
        <p
          role="alert"
          className="w-full rounded-lg bg-surface px-3 py-2 font-semibold text-danger"
        >
          {error}
        </p>
      )}
    </form>
  );
}

/**
 * How an invitation went: emailed, or ready to send yourself, with the link to copy and the whole message ready to open
 * in Outlook or your own email app.
 */
function Delivery({ sent, kind }: { sent: Sent; kind: Kind }) {
  const [copied, setCopied] = useState(false);
  const query = `subject=${encodeURIComponent(sent.subject)}&body=${encodeURIComponent(sent.body.replace(/\n/g, "\r\n"))}`;
  const mailto = `mailto:${sent.to}?${query}`;
  // Outlook on the web, with the work account. It works whatever the computer's default email app is.
  const outlook = `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(sent.to)}&${query}`;
  return (
    <div
      role="status"
      className={`mt-3 rounded-xl border p-3 ${sent.problem ? "border-[#f0c9a8]/50 bg-[#f0c9a8]/12" : "border-[#5fd690]/50 bg-[#5fd690]/12"}`}
    >
      <p className="text-sm font-semibold">
        {sent.sent
          ? `Emailed to ${sent.to} ✓ ${LINK_NOTE[kind]}`
          : sent.problem
            ? sent.problem
            : `Send this link to ${sent.to}. ${LINK_NOTE[kind]}`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          readOnly
          value={sent.link}
          aria-label="Invitation link"
          className="field min-w-0 flex-1 basis-64 bg-surface text-sm"
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className="btn-quiet"
          onClick={async () => {
            await navigator.clipboard.writeText(sent.link).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
        {!sent.sent && (
          <>
            <a href={outlook} target="_blank" rel="noreferrer" className="btn-quiet gap-2">
              <Glyph name="mail" className="size-4.5" />
              Open in Outlook
            </a>
            <a href={mailto} className="btn-quiet">
              Other email app
            </a>
          </>
        )}
      </div>
    </div>
  );
}

/** The fields of an invitation form, and its buttons. */
function InviteFields({
  fields,
  canEmail,
  busy,
  error,
  onCancel,
}: {
  fields: { label: string; type?: string; max: number; value: string; set: (v: string) => void }[];
  canEmail: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
}) {
  return (
    <>
      {fields.map((f, i) => (
        <label key={f.label}>
          <span className="mb-1 block font-semibold">{f.label}</span>
          <input
            className="field"
            type={f.type ?? "text"}
            required
            maxLength={f.max}
            autoFocus={i === 0}
            value={f.value}
            onChange={(e) => f.set(e.target.value)}
          />
        </label>
      ))}
      <div className="flex gap-2">
        <button className="btn gap-2" disabled={busy}>
          {canEmail && <Glyph name="mail" className="size-4.5" />}
          {busy ? (canEmail ? "Sending…" : "Making…") : canEmail ? "Send invitation" : "Make link"}
        </button>
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="col-span-full font-semibold text-danger">
          {error}
        </p>
      )}
    </>
  );
}

/** Invite someone at a customer company. With email set up, the app sends the invitation. */
export function InviteForm({
  companyId,
  companyName,
  canEmail,
}: {
  companyId: string;
  companyName: string;
  canEmail: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!open) {
    return (
      <div className="mt-4">
        <button
          type="button"
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand/40 px-4 py-3 font-semibold text-accent hover:border-brand hover:bg-brand-soft/50"
          onClick={() => {
            setSent(null);
            setOpen(true);
          }}
        >
          <Glyph name="plus" className="size-4.5" />
          Invite someone from {companyName}
        </button>
        {sent && <Delivery sent={sent} kind="customer" />}
      </div>
    );
  }
  return (
    <form
      className="mt-4 grid gap-3 rounded-xl bg-canvas/60 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          try {
            const answer = await invitePerson(companyId, name, email, canEmail);
            if (!("link" in answer)) return setError(answer.problem);
            setSent(answer);
            setName("");
            setEmail("");
            setOpen(false);
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <InviteFields
        fields={[
          { label: "Name", max: 80, value: name, set: setName },
          { label: "Email", type: "email", max: 160, value: email, set: setEmail },
        ]}
        canEmail={canEmail}
        busy={busy}
        error={error}
        onCancel={() => setOpen(false)}
      />
    </form>
  );
}

/** Send a prospect a personal link to the product tour. */
export function ProspectInviteForm({ canEmail }: { canEmail: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!open) {
    return (
      <div className="rounded-xl bg-surface p-5 text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white">
              <Glyph name="mail" className="size-5" />
            </span>
            <p>
              <strong className="block text-lg">Send a prospect the product tour</strong>
              <span className="text-muted">
                They get a personal link, with their details already filled in. Anyone can also open
                the tour at <strong>/explore</strong>.
              </span>
            </p>
          </div>
          <button
            type="button"
            className="btn gap-2"
            onClick={() => {
              setSent(null);
              setOpen(true);
            }}
          >
            <Glyph name="plus" className="size-4.5" />
            Invite a prospect
          </button>
        </div>
        {sent && <Delivery sent={sent} kind="tour" />}
      </div>
    );
  }
  return (
    <form
      className="grid gap-3 rounded-xl bg-surface p-4 text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)] sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          try {
            const answer = await inviteProspect(name, email, company, canEmail);
            if (!("link" in answer)) return setError(answer.problem);
            setSent(answer);
            setName("");
            setCompany("");
            setEmail("");
            setOpen(false);
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <InviteFields
        fields={[
          { label: "Name", max: 80, value: name, set: setName },
          { label: "Company", max: 120, value: company, set: setCompany },
          { label: "Email", type: "email", max: 160, value: email, set: setEmail },
        ]}
        canEmail={canEmail}
        busy={busy}
        error={error}
        onCancel={() => setOpen(false)}
      />
    </form>
  );
}

/** An open invitation: send it again, show its link, or withdraw it. */
export function InviteRow({
  kind,
  id,
  name,
  email,
  detail,
  canEmail,
  open = true,
  status,
}: {
  kind: Kind;
  id: string;
  name: string;
  email: string;
  /** Under the name: when it was sent, until when it works, or that they came. */
  detail: string;
  canEmail: boolean;
  /** False once a prospect has come: nothing more to do. */
  open?: boolean;
  /** A short label: "Waiting", "Visited"… */
  status?: string;
}) {
  const [sent, setSent] = useState<Sent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const again = (send: boolean) =>
    start(async () => {
      setError(null);
      try {
        const answer = await (kind === "customer" ? inviteAgain : tourInviteAgain)(id, send);
        if (answer) setSent(answer);
        else setError("This invitation doesn't work any more. Make a new one.");
      } catch {
        setError(FAILED);
      }
    });
  const action = "cursor-pointer text-sm font-semibold text-accent hover:underline";
  return (
    <li className="rounded-xl border border-line bg-surface px-3 py-2.5 text-ink">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Initials name={name} />
        <p className="min-w-0 flex-1 basis-56">
          <span className="font-semibold">{name}</span>{" "}
          <span className="break-all text-muted">{email}</span>
          <span className="block text-sm text-muted">{detail}</span>
        </p>
        {status && (
          <Pill tone={open ? "wait" : status === "Visited" ? "done" : "plain"}>{status}</Pill>
        )}
        {open && (
          <>
            {canEmail && (
              <button type="button" className={action} disabled={busy} onClick={() => again(true)}>
                {busy ? "Sending…" : "Send again"}
              </button>
            )}
            <button type="button" className={action} disabled={busy} onClick={() => again(false)}>
              Show link
            </button>
            <button
              type="button"
              className="cursor-pointer text-sm font-semibold text-danger hover:underline"
              disabled={busy}
              onClick={() =>
                start(() => (kind === "customer" ? withdrawInvite(id) : withdrawTourInvite(id)))
              }
            >
              Withdraw
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {sent && <Delivery sent={sent} kind={kind} />}
    </li>
  );
}

/** Removes a customer's access, after asking, or gives it back. */
export function AccessButton({
  userId,
  name,
  removed,
}: {
  userId: string;
  name: string;
  removed: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(false);
  const [busy, start] = useTransition();
  const change = (allowed: boolean) =>
    start(async () => {
      setError(false);
      try {
        await setCustomerAccess(userId, allowed);
        setAsking(false);
      } catch {
        setError(true);
      }
    });
  const link =
    "cursor-pointer text-sm font-semibold hover:underline disabled:cursor-wait disabled:opacity-60";
  if (removed) {
    return (
      <button
        type="button"
        className={`${link} text-accent`}
        disabled={busy}
        onClick={() => change(true)}
      >
        {busy ? "Giving back…" : "Give access back"}
      </button>
    );
  }
  if (!asking) {
    return (
      <button type="button" className={`${link} text-danger`} onClick={() => setAsking(true)}>
        Remove access
      </button>
    );
  }
  return (
    <span
      role="group"
      aria-label={`Remove ${name}'s access?`}
      className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1"
    >
      <span className="text-sm">
        {error ? (
          <span className="font-semibold text-danger">{FAILED}</span>
        ) : (
          `Sign ${name} out and stop their access?`
        )}
      </span>
      <button
        type="button"
        className="cursor-pointer rounded-md bg-[#a3292c] px-3 py-1 text-sm font-semibold text-white hover:bg-[#8a2225] disabled:opacity-60"
        disabled={busy}
        onClick={() => change(false)}
      >
        {busy ? "Removing…" : "Remove"}
      </button>
      <button
        type="button"
        className={`${link} text-muted`}
        disabled={busy}
        onClick={() => setAsking(false)}
      >
        Cancel
      </button>
    </span>
  );
}
