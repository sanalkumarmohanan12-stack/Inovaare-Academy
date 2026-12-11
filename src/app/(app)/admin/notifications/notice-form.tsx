"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Glyph } from "@/components/admin/ui";
import { checkNotice, sendNotification, type Check, type NoticeInput } from "./actions";

const FAILED = "That didn't work. Check your connection, and try again.";

type Training = {
  id: string;
  name: string;
  section: string;
  audiences: ("EMPLOYEE" | "CUSTOMER")[];
};
type Person = {
  id: string;
  name: string;
  email: string;
  audience: string;
  company: { name: string } | null;
};
type To = NoticeInput["target"]["to"];
type Draft = {
  to: string;
  name: string;
  subject: string;
  body: string;
  html: string;
  content: string;
};
/** The signature logo's place in an email's html (email.ts). */
const SIGNATURE_CID = "elevate-signature";

/** Today, yyyy-mm-dd, on this computer. */
const today = () => new Date().toLocaleDateString("en-CA");
/** A date some days from today, yyyy-mm-dd. */
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA");

/**
 * Sends a notification about one training: that it is out, or that it is to be completed by a date. It shows how many
 * people it goes to, and the email they get, and asks once more before sending.
 */
export function NoticeForm({
  trainings,
  companies,
  people,
}: {
  trainings: Training[];
  companies: { id: string; name: string }[];
  people: Person[];
}) {
  const [productId, setProductId] = useState(trainings[0]?.id ?? "");
  const [kind, setKind] = useState<NoticeInput["kind"]>("ASSIGNMENT");
  const [to, setTo] = useState<To>("everyone");
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? "");
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [due, setDue] = useState(inDays(30));
  const [message, setMessage] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [logo, setLogo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, start] = useTransition();

  const training = trainings.find((t) => t.id === productId);
  const forCustomers = training?.audiences.includes("CUSTOMER") ?? false;
  const forEmployees = training?.audiences.includes("EMPLOYEE") ?? false;

  const input = useMemo<NoticeInput>(
    () => ({
      productId,
      kind,
      target:
        to === "company" ? { to, companyId } : to === "people" ? { to, userIds: chosen } : { to },
      due: kind === "ASSIGNMENT" ? due : null,
      message: message.trim() || null,
    }),
    [productId, kind, to, companyId, chosen, due, message],
  );

  // How many people it goes to, and the email, as the form changes.
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      // Nobody ticked yet: nothing to count, and the form says to choose.
      if (input.target.to === "people" && input.target.userIds.length === 0) {
        setCheck({ problem: "Choose at least one person below." });
        return;
      }
      checkNotice(input)
        .then((answer) => current && setCheck(answer))
        .catch(() => current && setCheck({ problem: FAILED }));
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [input]);

  const matches = useMemo(() => {
    const words = search.trim().toLowerCase();
    return people
      .filter((p) => training?.audiences.includes(p.audience as "EMPLOYEE" | "CUSTOMER"))
      .filter(
        (p) =>
          !words || `${p.name} ${p.email} ${p.company?.name ?? ""}`.toLowerCase().includes(words),
      )
      .slice(0, 40);
  }, [people, search, training]);

  if (trainings.length === 0) {
    return (
      <p className="rounded-xl bg-surface p-6 text-ink">
        There are no published trainings to send yet. Publish one on the Admin page first.
      </p>
    );
  }

  const ready = check && check.problem === null && check.people > 0;
  const count = check && check.problem === null ? check.people : null;

  function send() {
    setError(null);
    start(async () => {
      try {
        const answer = await sendNotification(input);
        if (answer.problem !== null) {
          setError(answer.problem);
          return;
        }
        const { result } = answer;
        setDrafts(result.drafts);
        setLogo(result.logo);
        setOutcome(
          [
            `Sent to ${result.people} ${result.people === 1 ? "person" : "people"}.`,
            result.emailed > 0 ? `${result.emailed} emailed.` : null,
            result.failed > 0 ? `${result.failed} couldn't be emailed: ${result.problem}` : null,
            result.drafts.length > 0
              ? "Email isn't set up on the server: send each email below from Outlook."
              : result.emailed === 0 && result.failed === 0 && result.problem
                ? result.problem
                : null,
            result.finished > 0 ? `${result.finished} left out: they have finished it.` : null,
          ]
            .filter(Boolean)
            .join(" "),
        );
        setConfirming(false);
        setMessage("");
        setChosen([]);
      } catch {
        setError(FAILED);
      }
    });
  }

  const option = (active: boolean) =>
    `flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
      active
        ? "border-brand bg-brand-soft/50 shadow-[0_0_0_1px_var(--color-brand)]"
        : "border-line hover:border-brand/50"
    }`;

  return (
    <form
      className="grid gap-6 rounded-2xl bg-surface p-5 text-ink shadow-[0_8px_20px_rgb(5_13_33/0.3)] sm:p-7"
      onSubmit={(event) => {
        event.preventDefault();
        setOutcome(null);
        setDrafts([]);
        if (ready) setConfirming(true);
      }}
    >
      <label className="grid gap-1.5">
        <span className="font-semibold">Training</span>
        <select
          className="field"
          value={productId}
          onChange={(e) => {
            setProductId(e.target.value);
            setChosen([]);
          }}
        >
          {["COMPLIANCE", "PRODUCT"].map((section) => (
            <optgroup key={section} label={section === "COMPLIANCE" ? "Compliance" : "Products"}>
              {trainings
                .filter((t) => t.section === section)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-semibold">What to tell them</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={option(kind === "ASSIGNMENT")}>
            <input
              type="radio"
              name="kind"
              className="mt-1 accent-brand"
              checked={kind === "ASSIGNMENT"}
              onChange={() => setKind("ASSIGNMENT")}
            />
            <span>
              <strong className="block">Assign it, with a due date</strong>
              <span className="text-sm text-muted">They have to complete it by the date.</span>
            </span>
          </label>
          <label className={option(kind === "LAUNCH")}>
            <input
              type="radio"
              name="kind"
              className="mt-1 accent-brand"
              checked={kind === "LAUNCH"}
              onChange={() => setKind("LAUNCH")}
            />
            <span>
              <strong className="block">Announce a new training</strong>
              <span className="text-sm text-muted">It is ready for them, with no due date.</span>
            </span>
          </label>
        </div>
      </fieldset>

      {kind === "ASSIGNMENT" && (
        <label className="grid max-w-xs gap-1.5">
          <span className="font-semibold">Due date</span>
          <input
            type="date"
            className="field"
            required
            min={today()}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <span className="text-sm text-muted">They have until the end of this day.</span>
        </label>
      )}

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-semibold">Send to</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["everyone", "Everyone with access", "Every employee and customer who can open it"],
              ...(forEmployees && forCustomers
                ? [["employees", "Employees only", "Inovaare's own people"] as const]
                : []),
              ...(forCustomers && companies.length > 0
                ? [["company", "A customer company", "Everyone at one customer"] as const]
                : []),
              ["people", "Chosen people", "Pick people by name"],
            ] as const
          ).map(([value, label, note]) => (
            <label key={value} className={option(to === value)}>
              <input
                type="radio"
                name="to"
                className="mt-1 accent-brand"
                checked={to === value}
                onChange={() => setTo(value)}
              />
              <span>
                <strong className="block">{label}</strong>
                <span className="text-sm text-muted">{note}</span>
              </span>
            </label>
          ))}
        </div>

        {to === "company" && (
          <select
            className="field mt-1 max-w-md"
            aria-label="Customer company"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        {to === "people" && (
          <div className="mt-1 grid gap-2">
            <input
              className="field max-w-md"
              type="search"
              placeholder="Search by name, email or company"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <ul className="grid max-h-64 gap-1 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-2">
              {matches.length === 0 && (
                <li className="p-2 text-sm text-muted">No one found who can open this training.</li>
              )}
              {matches.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-brand-soft/50">
                    <input
                      type="checkbox"
                      className="accent-brand"
                      checked={chosen.includes(p.id)}
                      onChange={(e) =>
                        setChosen((list) =>
                          e.target.checked ? [...list, p.id] : list.filter((x) => x !== p.id),
                        )
                      }
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {p.company ? `${p.company.name} · ` : ""}
                        {p.email}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">{chosen.length} chosen</p>
          </div>
        )}
      </fieldset>

      <label className="grid gap-1.5">
        <span className="font-semibold">
          A note from the Elevate team <span className="font-normal text-muted">(optional)</span>
        </span>
        <textarea
          className="field min-h-24"
          maxLength={600}
          placeholder="e.g. This training is required for everyone who reviews delegated work."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      <div className="grid gap-3 border-t border-line pt-5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1" role="status">
          {to === "people" && chosen.length === 0 ? (
            <span className="text-muted">Tick the people to send it to in the list above.</span>
          ) : check === null ? (
            <span className="text-muted">Counting…</span>
          ) : check.problem !== null ? (
            <span className="font-semibold text-danger">{check.problem}</span>
          ) : (
            <>
              <Glyph name="person" className="size-4.5 text-accent" />
              <strong>
                {check.people} {check.people === 1 ? "person" : "people"}
              </strong>
              <span className="text-muted">will get this</span>
              {check.finished > 0 && (
                <span className="text-sm text-muted">
                  ({check.finished} left out: they have finished it)
                </span>
              )}
              {!check.canEmail && (
                <span className="w-full text-sm text-[#8a4b0f]">
                  Email isn&apos;t set up on the server, so it only goes under their bell in
                  Elevate.
                </span>
              )}
            </>
          )}
        </p>

        {showEmail && check && check.problem === null && (
          <div className="rounded-xl border border-line bg-canvas/50 p-4">
            <p className="text-sm text-muted">Subject</p>
            <p className="font-semibold">{check.subject}</p>
            <p className="mt-3 text-sm whitespace-pre-line">{check.body}</p>
          </div>
        )}

        {error && (
          <p role="alert" className="font-semibold text-danger">
            {error}
          </p>
        )}
        {outcome && (
          <p
            role="status"
            className="rounded-xl bg-[#e6f6ec] px-4 py-3 font-semibold text-[#1d6b3a]"
          >
            {outcome}
          </p>
        )}
        {drafts.length > 0 && <Drafts drafts={drafts} logo={logo} />}

        {confirming ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-soft/60 p-3">
            <p className="font-semibold">
              Send to {count} {count === 1 ? "person" : "people"} now?
            </p>
            <button type="button" className="btn gap-2" disabled={sending} onClick={send}>
              <Glyph name="mail" className="size-4.5" />
              {sending ? "Sending…" : "Yes, send it"}
            </button>
            <button
              type="button"
              className="btn-quiet"
              disabled={sending}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button className="btn gap-2" disabled={!ready}>
              <Glyph name="mail" className="size-4.5" />
              Send notification
            </button>
            <button
              type="button"
              className="btn-quiet gap-2"
              disabled={!check || check.problem !== null}
              onClick={() => setShowEmail((s) => !s)}
            >
              <Glyph name="eye" className="size-4.5" />
              {showEmail ? "Hide the email" : "Preview the email"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

/**
 * Without email set up on the server: each person's email, with their own link to the training, to send by hand.
 * "Open in Outlook web" starts a message in Outlook on the web with the address and subject, and copies the designed
 * email (the words, the button and the signature with the Elevate logo) to paste in with one keystroke: Outlook's link
 * itself can only carry plain text. "Download for Outlook" saves the whole email as a draft (.eml) for the Outlook app.
 */
function Drafts({ drafts, logo }: { drafts: Draft[]; logo: string | null }) {
  const [opened, setOpened] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const withLogo = (html: string) =>
    logo ? html.replace(`cid:${SIGNATURE_CID}`, `data:image/png;base64,${logo}`) : html;

  return (
    <div className="grid gap-2">
      {opened && (
        <p role="status" className="rounded-xl bg-brand-soft/60 px-4 py-3 text-sm">
          {copyFailed ? (
            <>
              The email couldn&apos;t be copied. Use <strong>Download for Outlook</strong> instead.
            </>
          ) : (
            <>
              <strong>The email for {opened} is copied.</strong> In the new Outlook message, click
              into the body and paste (<kbd>⌘V</kbd> on a Mac, <kbd>Ctrl+V</kbd> on Windows): the
              button and the Elevate logo come with it. Then press Send.
            </>
          )}
        </p>
      )}
      <ul className="grid gap-2 rounded-xl border border-line p-2">
        {drafts.map((d) => {
          // Outlook on the web, with the work account: it works whatever the computer's default email app is.
          const outlook = `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(d.to)}&subject=${encodeURIComponent(d.subject)}`;
          const done = opened === d.name;
          return (
            <li
              key={d.to}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-2 py-1.5 hover:bg-brand-soft/40"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{d.name}</span>
                <span className="block truncate text-sm text-muted">{d.to}</span>
              </span>
              <a
                href={outlook}
                target="_blank"
                rel="noreferrer"
                className={`${done ? "btn-quiet" : "btn"} gap-2`}
                title="Opens a new message in Outlook on the web, and copies the email to paste in"
                onClick={() => {
                  // Copied before the new tab takes the focus, while this click still counts.
                  const html = withLogo(d.content);
                  setOpened(d.name);
                  setCopyFailed(false);
                  navigator.clipboard
                    .write([
                      new ClipboardItem({
                        "text/html": new Blob([html], { type: "text/html" }),
                        "text/plain": new Blob([d.body], { type: "text/plain" }),
                      }),
                    ])
                    .catch(() => setCopyFailed(true));
                }}
              >
                <Glyph name={done ? "check" : "mail"} className="size-4.5" />
                {done ? "Copied ✓ now paste" : "Open in Outlook web"}
              </a>
              <button type="button" className="btn-quiet gap-2" onClick={() => download(d, logo)}>
                <Glyph name="upload" className="size-4.5 rotate-180" />
                Download for Outlook
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Text as base64 in lines of 76, as email wants it. */
function base64Lines(text: string, isBase64 = false) {
  const data = isBase64
    ? text
    : btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
  return data.match(/.{1,76}/g)?.join("\r\n") ?? "";
}

/**
 * Saves the email as an unsent draft (.eml): the Outlook app opens it as a new message, with the button and the logo,
 * ready to send.
 */
function download(d: Draft, logo: string | null) {
  const boundary = `elevate-${Math.random().toString(36).slice(2)}`;
  const word = (text: string) => `=?UTF-8?B?${base64Lines(text).replace(/\r\n/g, "")}?=`;
  const parts = [
    "X-Unsent: 1",
    `To: ${word(d.name)} <${d.to}>`,
    `Subject: ${word(d.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/related; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(d.html),
    ...(logo
      ? [
          `--${boundary}`,
          'Content-Type: image/png; name="elevate.png"',
          "Content-Transfer-Encoding: base64",
          `Content-ID: <${SIGNATURE_CID}>`,
          'Content-Disposition: inline; filename="elevate.png"',
          "",
          base64Lines(logo, true),
        ]
      : []),
    `--${boundary}--`,
    "",
  ];
  const file = new Blob([parts.join("\r\n")], { type: "message/rfc822" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${d.subject.replace(/[^\w ,-]+/g, "").slice(0, 60)} - ${d.name}.eml`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
