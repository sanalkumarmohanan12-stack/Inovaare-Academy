"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveName } from "@/app/(app)/profile/actions";
import { authClient } from "@/lib/auth-client";
import { avatarSrc, initialsOf } from "@/lib/avatar";

const FAILED = "That didn't work. Check your connection, and try again.";

function Card({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Message({ error, done }: { error: string | null; done?: string | null }) {
  if (error)
    return (
      <p role="alert" className="mt-3 font-semibold text-[#a3292c]">
        {error}
      </p>
    );
  return (
    <p role="status" className="mt-3 min-h-0 font-semibold text-[#17613a] empty:hidden">
      {done ?? ""}
    </p>
  );
}

/** The profile picture: upload a new one, or take it away. */
export function PictureCard({ name, image }: { name: string; image: string | null }) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(image);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const src = avatarSrc(current);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/profile/picture", {
        method: "POST",
        headers: { "content-type": "application/octet-stream" },
        body: file,
      });
      const answer = (await response.json().catch(() => ({}))) as {
        image?: string;
        error?: string;
      };
      if (!response.ok || !answer.image) throw new Error(answer.error ?? FAILED);
      setCurrent(answer.image);
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : FAILED);
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/profile/picture", { method: "DELETE" });
      if (!response.ok) throw new Error(FAILED);
      setCurrent(null);
      router.refresh();
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Profile picture" note="Shown at the top of every page. A square photo works best.">
      <div className="flex flex-wrap items-center gap-5">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Your profile picture" className="size-24 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-24 place-items-center rounded-full bg-brand text-3xl font-bold text-white"
          >
            {initialsOf(name)}
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/heic"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a picture"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            {busy ? "Saving…" : current ? "Upload a new picture" : "Upload a picture"}
          </button>
          {current && (
            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-lg px-3 font-semibold text-[#a3292c] hover:bg-[#fdf0f0]"
              disabled={busy}
              onClick={() => void remove()}
            >
              Remove
            </button>
          )}
        </div>
      </div>
      <Message error={error} />
    </Card>
  );
}

/** The name the app greets them with and prints on certificates. */
export function NameCard({ name }: { name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const trimmed = value.trim();
  return (
    <Card title="Your name" note="Used in the welcome, and printed on your new certificates.">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          setDone(null);
          start(async () => {
            try {
              const problem = await saveName(trimmed);
              if (problem) return setError(problem);
              setSaved(trimmed);
              setDone("Your name is saved.");
              router.refresh();
            } catch {
              setError(FAILED);
            }
          });
        }}
      >
        <label className="min-w-0 flex-1 basis-64">
          <span className="mb-1 block font-semibold">Full name</span>
          <input
            className="field"
            required
            maxLength={80}
            autoComplete="name"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setDone(null);
            }}
          />
        </label>
        <button className="btn" disabled={busy || trimmed.length < 2 || trimmed === saved}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
      <Message error={error} done={done} />
    </Card>
  );
}

/** A new password, after the current one. */
export function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [others, setOthers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const short = next.length > 0 && next.length < 10;
  const different = again.length > 0 && again !== next;

  return (
    <Card
      title="Password"
      note="At least 10 characters. A few words together are easy to remember."
    >
      <form
        className="grid max-w-md gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setError(null);
          setDone(null);
          if (next.length < 10) return setError("The new password needs at least 10 characters.");
          if (next !== again) return setError("The two new passwords aren't the same.");
          if (next === current) return setError("The new password is the same as the current one.");
          setBusy(true);
          const { error: problem } = await authClient
            .changePassword({
              currentPassword: current,
              newPassword: next,
              revokeOtherSessions: others,
            })
            .catch(() => ({ error: { code: "NETWORK", message: FAILED } }));
          setBusy(false);
          if (problem) {
            setError(
              problem.code === "INVALID_PASSWORD"
                ? "Your current password isn't right."
                : (problem.message ?? FAILED),
            );
            return;
          }
          setCurrent("");
          setNext("");
          setAgain("");
          setDone(
            others
              ? "Your password is changed, and your other devices are signed out."
              : "Your password is changed.",
          );
        }}
      >
        <label>
          <span className="mb-1 block font-semibold">Current password</span>
          <input
            type="password"
            className="field"
            required
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </label>
        <label>
          <span className="mb-1 block font-semibold">New password</span>
          <input
            type="password"
            className="field"
            required
            minLength={10}
            autoComplete="new-password"
            aria-invalid={short || undefined}
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
          {short && (
            <span className="mt-1 block text-sm text-muted">
              {10 - next.length} more character{next.length === 9 ? "" : "s"}
            </span>
          )}
        </label>
        <label>
          <span className="mb-1 block font-semibold">New password again</span>
          <input
            type="password"
            className="field"
            required
            autoComplete="new-password"
            aria-invalid={different || undefined}
            value={again}
            onChange={(event) => setAgain(event.target.value)}
          />
          {different && (
            <span className="mt-1 block text-sm text-[#a3292c]">
              Not the same as the new password
            </span>
          )}
        </label>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-4.5 accent-brand"
            checked={others}
            onChange={(event) => setOthers(event.target.checked)}
          />
          <span>Sign out on my other devices</span>
        </label>
        <div>
          <button className="btn" disabled={busy || !current || !next || !again}>
            {busy ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
      <Message error={error} done={done} />
    </Card>
  );
}

/** Signs out every other browser where this account is signed in. */
export function DevicesCard({ others }: { others: number }) {
  const router = useRouter();
  const [count, setCount] = useState(others);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Card
      title="Signed-in devices"
      note={
        count === 0
          ? "You are only signed in here."
          : `You are also signed in on ${count} other device${count === 1 ? "" : "s"} or browser${count === 1 ? "" : "s"}.`
      }
    >
      <button
        type="button"
        className="btn-quiet"
        disabled={busy || count === 0}
        onClick={async () => {
          setError(null);
          setBusy(true);
          const { error: problem } = await authClient
            .revokeOtherSessions()
            .catch(() => ({ error: { message: FAILED } }));
          setBusy(false);
          if (problem) return setError(problem.message ?? FAILED);
          setCount(0);
          router.refresh();
        }}
      >
        {busy ? "Signing out…" : "Sign out everywhere else"}
      </button>
      <Message error={error} />
    </Card>
  );
}
