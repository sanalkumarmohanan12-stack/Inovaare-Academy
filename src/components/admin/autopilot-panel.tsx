"use client";

import { useState } from "react";
import { closeBuilding, resumeBuilding, stopBuilding } from "@/app/(app)/admin/actions";
import type { AutopilotView } from "@/lib/studio/autopilot";
import { IconButton } from "./ui";

type Part = AutopilotView["outline"];

const ACTIVE = ["outline", "topics", "assessment", "videos"];
export const isBuilding = (autopilot: AutopilotView | null) =>
  Boolean(autopilot && ACTIVE.includes(autopilot.stage));

/** A tick, a spinner, a cross or a dot. */
function Mark({ state }: { state: Part }) {
  if (state === "done")
    return (
      <span
        role="img"
        aria-label="Done"
        className="grid size-5 shrink-0 place-items-center rounded-full bg-[#2c8a59] text-xs text-white"
      >
        ✓
      </span>
    );
  if (state === "failed")
    return (
      <span
        role="img"
        aria-label="Failed"
        className="grid size-5 shrink-0 place-items-center rounded-full bg-[#bd2e2e] text-xs text-white"
      >
        ✕
      </span>
    );
  if (state === "working")
    return (
      <span
        role="img"
        aria-label="Working"
        className="size-5 shrink-0 animate-spin rounded-full border-[3px] border-brand/25 border-t-brand motion-reduce:animate-none"
      />
    );
  return (
    <span
      role="img"
      aria-label="Waiting"
      className="size-5 shrink-0 rounded-full border-2 border-line"
    />
  );
}

/** How far Claude is with building the training from the master prompt. */
export function AutopilotPanel({
  id,
  autopilot,
  onChange,
  onShow,
}: {
  id: string;
  autopilot: AutopilotView;
  /** Asks the server for the new state. */
  onChange: () => Promise<void>;
  onShow: (topicId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const { stage, topics } = autopilot;
  const building = isBuilding(autopilot);
  const written = topics.filter((t) => t.state === "done").length;
  const videosPart: Part = stage === "videos" ? "working" : stage === "done" ? "done" : "waiting";

  const run = (action: () => Promise<unknown>) => async () => {
    setBusy(true);
    setError(null);
    try {
      const problem = await action();
      if (typeof problem === "string") setError(problem);
      await onChange();
    } catch {
      setError("That didn't work. Check your connection, and try again.");
    } finally {
      setBusy(false);
    }
  };

  const headline = {
    outline: "Claude is planning the sections and topics…",
    topics: `Claude is writing the topics: ${written} of ${topics.length} done…`,
    assessment: "Claude is writing the final assessment…",
    videos: `Making the animated videos: ${autopilot.videosLeft} left…`,
    done: "Claude has built the training. Check it, change what you like, and publish.",
    failed: "Claude stopped because of a problem.",
    stopped: "You stopped Claude. What it wrote is kept.",
  }[stage];

  const tone =
    stage === "failed"
      ? "border-[#ff8a85]/40 bg-[#ff8a85]/12"
      : stage === "done"
        ? "border-[#b9e3c8] bg-linear-to-r from-[#e6f6ec] to-surface"
        : "border-brand/25 bg-linear-to-r from-brand-soft to-surface";

  return (
    <section
      aria-label="Built by Claude"
      className={`mx-4 mt-3 rounded-xl border px-4 py-3 sm:mx-5 ${tone}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" className="mr-auto min-w-0 font-semibold">
          {headline}
          {autopilot.error && stage === "failed" && (
            <span className="block font-normal">{autopilot.error}</span>
          )}
        </p>
        <button
          type="button"
          className="cursor-pointer text-sm font-semibold text-accent hover:underline"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide the steps" : "Show the steps"}
        </button>
        {building && (
          <button
            type="button"
            className="btn-quiet"
            disabled={busy}
            onClick={run(() => stopBuilding(id))}
          >
            Stop
          </button>
        )}
        {(stage === "failed" || stage === "stopped") && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={run(() => resumeBuilding(id))}
          >
            {stage === "failed" ? "Try again" : "Go on"}
          </button>
        )}
        {!building && (
          <IconButton
            name="close"
            label="Close"
            onClick={() => void run(() => closeBuilding(id))()}
          />
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}
      {building && (
        <p className="mt-1 text-sm text-muted">
          This goes on when you close the page. You can look at what is written, but wait with
          changes until Claude is done, so that nothing is overwritten.
        </p>
      )}
      {open && (
        <ol className="mt-3 grid gap-1.5 text-[0.9375rem]">
          <li className="flex items-center gap-2.5">
            <Mark state={autopilot.outline} />
            Plan the sections and topics
          </li>
          <li>
            <div className="flex items-center gap-2.5">
              <Mark
                state={
                  topics.length > 0 && written === topics.length
                    ? "done"
                    : topics.some((t) => t.state === "failed")
                      ? "failed"
                      : topics.some((t) => t.state === "working")
                        ? "working"
                        : "waiting"
                }
              />
              Write every topic{topics.length > 0 && ` (${written} of ${topics.length})`}
            </div>
            {topics.length > 0 && (
              <ol className="mt-1.5 ml-7 grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
                {topics.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onShow(t.id)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-white/70"
                    >
                      <Mark state={t.state} />
                      <span className="min-w-0 truncate">{t.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </li>
          <li className="flex items-center gap-2.5">
            <Mark state={autopilot.assessment} />
            Write the final assessment for the certificate
          </li>
          {autopilot.videos && (
            <li className="flex items-center gap-2.5">
              <Mark state={videosPart} />
              Make the animated videos
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
