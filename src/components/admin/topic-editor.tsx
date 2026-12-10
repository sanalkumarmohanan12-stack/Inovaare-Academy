"use client";

import { useEffect, useRef, useState } from "react";
import type { Connections } from "@/lib/studio/connections";
import {
  newId,
  inOrder,
  newStep,
  unfinished,
  WALKTHROUGH,
  type Draft,
  type DraftStep,
  type DraftTopic,
  type StepType,
} from "@/lib/studio/draft";
import type { TrainingState } from "@/lib/studio/state";
import { GuideflowImport } from "./guideflow-import";
import { StepCard, TYPES, type WriteVideo } from "./step-card";
import { Choice, Field, Glyph, IconButton, moved, type GlyphName } from "./ui";
import { sortScreens, uploadPicture, uploadVideo } from "./upload";

/** The ways to bring a product walkthrough into a topic. */
const WALKS: {
  id: "screens" | "videos" | "html" | "link";
  name: string;
  text: string;
  glyph: GlyphName;
}[] = [
  {
    id: "screens",
    name: "Upload screenshots",
    text: "Pictures of the screens. You show where to click",
    glyph: "screen",
  },
  {
    id: "videos",
    name: "Upload videos",
    text: "MP4 recordings of the screen, one step each",
    glyph: "film",
  },
  {
    id: "html",
    name: "Upload a Guideflow HTML",
    text: "The file that Guideflow downloads. Claude writes the steps",
    glyph: "upload",
  },
  {
    id: "link",
    name: "Paste a Guideflow link",
    text: "The walkthrough's link. Claude writes the steps",
    glyph: "link",
  },
];

type Props = {
  trainingId: string;
  /** Saves the draft. False if that didn't work. */
  save: () => Promise<boolean>;
  /** Asks the server what has changed, such as Claude's steps. */
  refresh: () => Promise<void>;
  draft: Draft;
  topic: DraftTopic;
  state: TrainingState;
  connections: Connections;
  /** The step that is open for editing. */
  open: string | null;
  onOpen: (stepId: string | null) => void;
  /** Changes the topic as it is at that moment, also after an upload. */
  onChange: (edit: (topic: DraftTopic) => DraftTopic) => void;
  onDeleteStep: (stepId: string) => void;
  onMove: (by: -1 | 1) => void;
  onSection: (sectionId: string) => void;
  onDelete: () => void;
  onMake: (stepIds: string[]) => void;
  onAsk: (about: string) => Promise<string | null>;
  onWrite: WriteVideo;
  onConnect: (stepId: string, link: string) => Promise<string | null>;
  onDismiss: (planId: string) => void;
};

/** One topic with its steps. */
export function TopicEditor(props: Props) {
  const { draft, topic, state, connections, open, onOpen, onChange } = props;
  const [uploading, setUploading] = useState<{
    what: "screenshot" | "video";
    done: number;
    of: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The ways to bring in a product walkthrough are shown, or one of them. */
  const [walk, setWalk] = useState<"choose" | "html" | "link" | null>(null);
  const screens = useRef<HTMLInputElement>(null);
  const videos = useRef<HTMLInputElement>(null);

  const section = draft.sections.find((s) => s.topics.some((t) => t.id === topic.id))!;
  const place = section.topics.findIndex((t) => t.id === topic.id);
  const steps = topic.steps;
  const plan = state.plans.find((p) => p.topicId === topic.id);
  const toMake = steps.filter(
    (s) => !unfinished(s) && ["open", "failed"].includes(state.steps[s.id]?.state ?? "open"),
  );
  const questions = steps.some((s) => s.type === "question");

  const setSteps = (edit: (steps: DraftStep[]) => DraftStep[]) =>
    onChange((t) => ({ ...t, steps: edit(t.steps).slice(0, 40) }));

  // Show a step that was opened from elsewhere, such as the list of what is missing.
  useEffect(() => {
    if (open) document.getElementById(open)?.scrollIntoView({ block: "nearest" });
  }, [open]);

  function add(type: StepType) {
    if (type === "screen") return setWalk(walk ? null : "choose");
    const step = newStep(type);
    // A new instructor video has the avatar of the one before it.
    if (step.type === "instructor") {
      const before = draft.sections
        .flatMap((s) => s.topics.flatMap((t) => t.steps))
        .findLast((s) => s.type === "instructor" && s.avatar);
      if (before?.type === "instructor") step.avatar = before.avatar;
    }
    setSteps((all) => [...all, step]);
    onOpen(step.id);
  }

  async function addScreens(files: File[]) {
    if (files.length === 0) return;
    setError(null);
    setWalk(null);
    const sorted = sortScreens(files).slice(0, 40 - steps.length);
    setUploading({ what: "screenshot", done: 0, of: sorted.length });
    for (const [i, { file, words }] of sorted.entries()) {
      try {
        const image = await uploadPicture(file);
        const step = newStep("screen");
        const script = words && !/[.!?]$/.test(words) ? `${words}.` : words;
        setSteps((all) => [
          ...all,
          { ...step, title: words.slice(0, 80), script, image } as DraftStep,
        ]);
        if (i === 0) onOpen(step.id);
      } catch (problem) {
        setError(`${file.name}: ${(problem as Error).message}`);
      }
      setUploading({ what: "screenshot", done: i + 1, of: sorted.length });
    }
    setUploading(null);
  }

  /** Screen recordings, each a step of its own, in the order of their names. */
  async function addVideos(files: File[]) {
    if (files.length === 0) return;
    setError(null);
    setWalk(null);
    const sorted = sortScreens(files).slice(0, 40 - steps.length);
    setUploading({ what: "video", done: 0, of: sorted.length });
    for (const [i, { file, words }] of sorted.entries()) {
      try {
        const video = await uploadVideo(file);
        const step = newStep("video");
        setSteps((all) => [...all, { ...step, title: words.slice(0, 80), video } as DraftStep]);
        if (i === 0) onOpen(step.id);
      } catch (problem) {
        setError(`${file.name}: ${(problem as Error).message}`);
      }
      setUploading({ what: "video", done: i + 1, of: sorted.length });
    }
    setUploading(null);
  }

  return (
    <div className="mx-auto max-w-4xl">
      {draft.sections.length > 1 && (
        <Choice
          label="Section"
          value={section.id}
          options={Object.fromEntries(
            inOrder(draft.sections).map((s) => [
              s.id,
              `${s.walkthrough ? `${WALKTHROUGH} › ` : ""}${s.title || "No name"}`,
            ]),
          )}
          onChange={props.onSection}
        />
      )}
      <div className="mt-1 flex items-center gap-2">
        <input
          aria-label="Name of the topic"
          placeholder="Name of the topic"
          maxLength={80}
          value={topic.title}
          onChange={(event) => onChange((t) => ({ ...t, title: event.target.value }))}
          className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-2xl font-bold placeholder:text-muted hover:border-line focus:bg-surface"
        />
        <div className="flex">
          <IconButton
            name="up"
            label="Move topic up"
            disabled={place === 0}
            onClick={() => props.onMove(-1)}
          />
          <IconButton
            name="down"
            label="Move topic down"
            disabled={place === section.topics.length - 1}
            onClick={() => props.onMove(1)}
          />
          <IconButton name="trash" danger label="Delete topic" onClick={props.onDelete} />
        </div>
      </div>

      {topic.check.length > 0 && (
        <details
          open
          className="mt-3 rounded-xl border border-[#e3c878]/50 bg-[#e3c878]/15 px-4 py-3"
        >
          <summary className="cursor-pointer font-bold">
            Check these facts before you publish ({topic.check.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {topic.check.map((fact, i) => (
              <li key={fact}>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() =>
                      onChange((t) => ({ ...t, check: t.check.filter((_, k) => k !== i) }))
                    }
                    className="mt-1 size-4.5 shrink-0"
                  />
                  {fact}
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">
            Claude wrote these without a source from you. Tick what is right.
          </p>
        </details>
      )}

      <ol className="mt-4 space-y-3">
        {steps.map((step, i) => (
          <StepCard
            key={step.id}
            step={step}
            number={i + 1}
            state={state.steps[step.id]}
            presenter={draft.presenter}
            connections={connections}
            open={open === step.id}
            first={i === 0}
            last={i === steps.length - 1}
            onToggle={() => onOpen(open === step.id ? null : step.id)}
            onChange={(changed) =>
              setSteps((all) => all.map((s) => (s.id === changed.id ? changed : s)))
            }
            onUpload={(part) =>
              setSteps((all) =>
                all.map((s) => (s.id === step.id ? ({ ...s, ...part } as DraftStep) : s)),
              )
            }
            onMove={(by) =>
              setSteps((all) =>
                moved(
                  all,
                  all.findIndex((s) => s.id === step.id),
                  by,
                ),
              )
            }
            onCopy={() => {
              const copy = { ...step, id: newId() };
              setSteps((all) => all.toSpliced(i + 1, 0, copy));
              onOpen(copy.id);
            }}
            onDelete={() => props.onDeleteStep(step.id)}
            onMake={() => props.onMake([step.id])}
            onWrite={props.onWrite}
            onConnect={(link) => props.onConnect(step.id, link)}
          />
        ))}
      </ol>

      {toMake.length > 1 && (
        <button
          type="button"
          className="btn mt-4"
          onClick={() => props.onMake(toMake.map((s) => s.id))}
        >
          Make all {toMake.length} videos and recordings
        </button>
      )}

      {(connections.claude || plan) && (
        <AskClaude
          key={topic.id}
          topic={topic}
          plan={plan}
          onBrief={(brief) => onChange((t) => ({ ...t, brief }))}
          onAsk={props.onAsk}
          onDismiss={props.onDismiss}
        />
      )}

      <section aria-labelledby="add" className="mt-6">
        <h2 id="add" className="mb-2 text-lg font-bold">
          {steps.length === 0 ? "What comes first?" : "Add a step"}
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(TYPES) as StepType[]).map((type) => {
            const off = type === "instructor" && !connections.heygenVideo;
            return (
              <button
                key={type}
                type="button"
                disabled={steps.length >= 40 || uploading !== null}
                onClick={() => add(type)}
                className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left leading-snug shadow-[0_2px_6px_rgb(13_23_48/0.07)] hover:border-brand disabled:cursor-default disabled:opacity-50"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-accent">
                  <Glyph name={TYPES[type].glyph} className="size-6" />
                </span>
                <span>
                  <strong className="block">{TYPES[type].name}</strong>
                  <span className="text-sm text-muted">
                    {off ? "Write it now. HeyGen isn't connected yet" : TYPES[type].text}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {walk && (
          <div className="mt-3 rounded-2xl border border-brand bg-surface p-4">
            <div className="flex items-center gap-2">
              {walk !== "choose" && (
                <IconButton name="back" label="Other ways" onClick={() => setWalk("choose")} />
              )}
              <h3 className="mr-auto font-bold">
                {walk === "html"
                  ? "Upload a Guideflow HTML"
                  : walk === "link"
                    ? "Paste a Guideflow link"
                    : "How do you have the walkthrough?"}
              </h3>
              <IconButton name="close" label="Close" onClick={() => setWalk(null)} />
            </div>
            {walk === "choose" ? (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {WALKS.map((way) => {
                  const off = (way.id === "html" || way.id === "link") && !connections.claude;
                  return (
                    <button
                      key={way.id}
                      type="button"
                      disabled={off}
                      onClick={() =>
                        way.id === "screens"
                          ? screens.current?.click()
                          : way.id === "videos"
                            ? videos.current?.click()
                            : setWalk(way.id)
                      }
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-left leading-snug hover:border-brand hover:bg-brand-soft/40 disabled:cursor-default disabled:opacity-50"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-accent">
                        <Glyph name={way.glyph} className="size-5.5" />
                      </span>
                      <span>
                        <strong className="block">{way.name}</strong>
                        <span className="text-sm text-muted">
                          {off ? "Claude isn't connected yet" : way.text}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3">
                <GuideflowImport
                  key={walk}
                  trainingId={props.trainingId}
                  topicId={topic.id}
                  only={walk}
                  claude={connections.claude}
                  freeVoice={draft.presenter === "ava"}
                  save={props.save}
                  refresh={props.refresh}
                  onSent={() => setWalk(null)}
                />
                {steps.length > 0 && (
                  <p className="mt-2 px-1 text-[0.8125rem] text-muted">
                    The steps come after the {steps.length} that the topic has
                    {steps.length > 14 ? `, up to ${40 - steps.length} more` : ""}.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        <input
          ref={videos}
          type="file"
          multiple
          tabIndex={-1}
          aria-label="Screen recordings"
          accept="video/mp4"
          className="sr-only"
          onChange={(event) => {
            void addVideos([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <input
          ref={screens}
          type="file"
          multiple
          tabIndex={-1}
          aria-label="Screenshots"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => {
            void addScreens([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <p role="status" className="mt-2 text-sm text-muted">
          {uploading
            ? `Uploading ${uploading.what} ${Math.min(uploading.done + 1, uploading.of)} of ${uploading.of}…`
            : "Tip: choose many screenshots at once. Names like “1. Click New Intake.png” give the order and the first words. Use test data only."}
        </p>
        {error && (
          <p role="alert" className="mt-1 font-semibold text-danger">
            {error}
          </p>
        )}
      </section>

      <details className="mt-6 border-t border-line pt-4">
        <summary className="w-fit cursor-pointer font-semibold text-muted">More options</summary>
        <div className="mt-3 space-y-4">
          <Field
            label="Short description (optional)"
            max={200}
            value={topic.summary}
            onChange={(summary) => onChange((t) => ({ ...t, summary }))}
          />
          <div>
            <label className="flex w-fit cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="size-5 accent-brand"
                disabled={!questions && topic.passMark === null}
                checked={topic.passMark !== null}
                onChange={(event) =>
                  onChange((t) => ({ ...t, passMark: event.target.checked ? 80 : null }))
                }
              />
              This is a test that people have to pass
            </label>
            {topic.passMark !== null ? (
              <label className="mt-2 flex items-center gap-2">
                They need
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="field w-20"
                  value={topic.passMark}
                  onChange={(event) => {
                    const mark = Math.round(Number(event.target.value));
                    onChange((t) => ({ ...t, passMark: Math.max(1, Math.min(100, mark || 1)) }));
                  }}
                />
                percent of the questions right
              </label>
            ) : (
              !questions && <p className="text-sm text-muted">Add questions first.</p>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}

type AskProps = {
  topic: DraftTopic;
  plan: TrainingState["plans"][number] | undefined;
  onBrief: (brief: string) => void;
  onAsk: (about: string) => Promise<string | null>;
  onDismiss: (planId: string) => void;
};

/** Claude writes the steps of the topic. */
function AskClaude({ topic, plan, onBrief, onAsk, onDismiss }: AskProps) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || (plan !== undefined && plan.state !== "failed");
  return (
    <details
      open={topic.steps.length === 0 || busy}
      className="mt-5 rounded-2xl border border-line bg-surface p-4"
    >
      <summary className="cursor-pointer text-lg font-bold">
        {topic.steps.length === 0 ? "Let Claude write this topic" : "Let Claude write more"}
      </summary>
      <Field
        className="mt-3"
        label="What should people learn here?"
        hint="Paste a policy or your notes here, so that Claude keeps to them."
        lines={5}
        max={8000}
        value={topic.brief}
        onChange={onBrief}
      />
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="btn gap-2"
          disabled={busy || !topic.title.trim()}
          onClick={async () => {
            setSending(true);
            setError(null);
            if (plan) onDismiss(plan.id);
            setError(await onAsk(topic.brief).catch(() => "That didn't work. Try again."));
            setSending(false);
          }}
        >
          <Glyph name="spark" />
          {busy ? "Claude is writing…" : "Write the steps"}
        </button>
        <p role="status" className={error || plan?.error ? "text-danger" : "text-muted"}>
          {error ??
            plan?.error ??
            (busy
              ? "This takes about a minute."
              : topic.title.trim()
                ? "You can change everything afterwards."
                : "Give the topic a name first.")}
        </p>
      </div>
    </details>
  );
}
