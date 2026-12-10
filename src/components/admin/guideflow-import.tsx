"use client";

import { useId, useRef, useState } from "react";
import type { TrainingState } from "@/lib/studio/state";
import { Glyph } from "./ui";

type Plan = TrainingState["plans"][number];

/** The file, and what the browser could see in it before it is sent. */
type Attached = { file: File; screens: number };

const MB = 1024 * 1024;
const MAX_MB = 80;

const sizeOf = (bytes: number) =>
  bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1)} MB`;

/**
 * Where a Guideflow walkthrough comes in: the HTML file that Guideflow downloads is dropped here, or chosen, or the link
 * to the walkthrough is pasted. Under the Product Walkthrough it becomes a new subsection, and while Claude writes the
 * steps, this says how far it is. In a topic (`topicId`), the screens become steps of the topic.
 */
export function GuideflowImport({
  trainingId,
  topicId,
  only,
  claude,
  freeVoice,
  plan,
  save,
  refresh,
  onDismiss,
  onSent,
}: {
  trainingId: string;
  /** The topic whose steps the screens become, instead of a subsection. */
  topicId?: string;
  /** Only the file, or only the link. */
  only?: "html" | "link";
  claude: boolean;
  /** Ava's voice is free, so the recordings and videos are made right away. */
  freeVoice: boolean;
  plan?: Plan;
  /** Saves the draft, before the steps are added to it. False if that didn't work. */
  save: () => Promise<boolean>;
  /** Asks the server how far it is. */
  refresh: () => Promise<void>;
  onDismiss?: (planId: string) => void;
  /** Claude has it. */
  onSent?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const [attached, setAttached] = useState<Attached | null>(null);
  const [link, setLink] = useState("");
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState<"html" | "link" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const working = plan?.state === "working";
  const closed = working || sending !== null || !claude;
  const made = topicId
    ? "Claude writes a step for each screen, with what the voice says and where to click."
    : "Claude makes a new subsection from it: an animated overview, the screens as steps, and three questions.";

  /** Looks at the file before anything is sent: is it an export with pictures in it? */
  async function attach(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!/\.html?$/i.test(file.name) && file.type !== "text/html") {
      return setError("Attach the HTML file that Guideflow downloads.");
    }
    if (file.size > MAX_MB * MB) return setError(`This file is larger than ${MAX_MB} MB.`);
    const text = await file.text().catch(() => "");
    const screens = (text.match(/<img\b[^>]*?\bsrc="data:image\//gi) ?? []).length;
    if (screens === 0) {
      return setError(
        "There are no pictures in this file. In Guideflow, download the walkthrough as HTML.",
      );
    }
    setAttached({ file, screens });
  }

  async function send(what: "html" | "link") {
    if (what === "html" ? !attached : !link.trim()) return;
    setSending(what);
    setError(null);
    try {
      if (!(await save())) throw new Error("Your changes couldn't be saved. Try again.");
      const query = topicId ? `?topic=${encodeURIComponent(topicId)}` : "";
      const response = await fetch(`/api/admin/trainings/${trainingId}/guideflow${query}`, {
        method: "POST",
        ...(what === "html"
          ? { headers: { "content-type": "application/octet-stream" }, body: attached!.file }
          : {
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ link: link.trim() }),
            }),
      }).catch(() => null);
      const answer = await response?.json().catch(() => null);
      if (!response?.ok) {
        throw new Error(answer?.error ?? "That didn't work. Check your connection, and try again.");
      }
      if (what === "html") setAttached(null);
      else setLink("");
      await refresh();
      onSent?.();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setSending(null);
    }
  }

  const linkForm = (
    <form
      className={only === "link" ? "" : "mt-2"}
      onSubmit={(event) => {
        event.preventDefault();
        void send("link");
      }}
    >
      <label className="block px-1 text-[0.8125rem] font-semibold" htmlFor={`${hint}-link`}>
        {only === "link" ? "The link to the walkthrough" : "Or paste the link to the walkthrough"}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={`${hint}-link`}
          type="url"
          inputMode="url"
          placeholder="https://app.guideflow.com/player/…"
          maxLength={2000}
          value={link}
          disabled={closed}
          onChange={(event) => setLink(event.target.value)}
          className="field min-w-0 flex-1 py-1.5 text-sm"
        />
        <button
          type="submit"
          className="btn-quiet shrink-0 gap-1.5"
          disabled={closed || !link.trim()}
        >
          <Glyph name="link" className="size-4" />
          {sending === "link" ? "Reading…" : "Use it"}
        </button>
      </div>
      <p className="mt-1 px-1 text-[0.8125rem] text-muted">
        {sending === "link"
          ? "Getting the screens from Guideflow…"
          : `In Guideflow, choose Share and copy the link. ${made}`}
      </p>
    </form>
  );

  return (
    <section aria-label="Attach a Guideflow walkthrough" className={topicId ? "" : "mx-1 mt-2"}>
      {only === "link" ? null : attached ? (
        <div className="rounded-xl border border-line bg-brand-soft/40 p-3">
          <div className="flex items-start gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-[0.6875rem] font-bold text-accent">
              HTML
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" title={attached.file.name}>
                {attached.file.name}
              </p>
              <p className="text-[0.8125rem] text-muted">
                {sizeOf(attached.file.size)} · {attached.screens}{" "}
                {attached.screens === 1 ? "screen" : "screens"}
              </p>
            </div>
            {!sending && (
              <button
                type="button"
                aria-label="Remove the file"
                onClick={() => setAttached(null)}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-brand-soft"
              >
                <Glyph name="close" className="size-4" />
              </button>
            )}
          </div>
          <p className="mt-2 text-[0.8125rem] text-muted">
            {made}{" "}
            {freeVoice
              ? "Ava's voice and the videos follow at no cost."
              : "You make Sanal's recordings afterwards."}
          </p>
          <button
            type="button"
            className="btn mt-3 w-full"
            disabled={closed}
            onClick={() => void send("html")}
          >
            {sending === "html"
              ? "Reading the screens…"
              : topicId
                ? "Make the steps"
                : "Make the walkthrough"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={closed}
          aria-describedby={hint}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            if (!closed) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            if (!closed) void attach(event.dataTransfer.files[0]);
          }}
          className={`flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-3 py-4 text-center transition-colors disabled:cursor-default disabled:opacity-60 ${
            over
              ? "border-accent bg-brand-soft"
              : "border-line hover:border-accent hover:bg-brand-soft/50"
          }`}
        >
          <Glyph name="upload" className="size-6 text-accent" />
          <span className="font-semibold text-accent">Attach a Guideflow walkthrough</span>
          <span id={hint} className="text-[0.8125rem] text-muted">
            {claude
              ? "Drop the HTML file here, or click to choose it"
              : "Claude isn't connected yet. It writes the steps from the pictures."}
          </span>
        </button>
      )}
      {only !== "html" && linkForm}
      <input
        ref={input}
        type="file"
        accept=".html,.htm,text/html"
        hidden
        onChange={(event) => {
          void attach(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {error && (
        <p role="alert" className="mt-2 px-1 text-[0.8125rem] text-danger">
          {error}
        </p>
      )}

      {plan && plan.state !== "ready" && (
        <div role="status" className="mt-2 flex items-start gap-2 px-1 text-[0.8125rem]">
          {working ? (
            <>
              <span
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-brand/25 border-t-brand motion-reduce:animate-none"
              />
              <span className="text-muted">
                Claude is turning the walkthrough into topics and steps. This takes a few minutes.
              </span>
            </>
          ) : (
            <span className="text-danger">
              {plan.error ?? "The walkthrough couldn't be made."}{" "}
              <button
                type="button"
                className="cursor-pointer font-semibold underline"
                onClick={() => onDismiss?.(plan.id)}
              >
                Close
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
