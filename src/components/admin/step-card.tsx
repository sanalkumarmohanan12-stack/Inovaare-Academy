"use client";

import { useEffect, useRef, useState } from "react";
import type { Connections } from "@/lib/studio/connections";
import {
  PRESENTERS,
  SCRIPT_MAX,
  secondsOf,
  thumbnailOf,
  unfinished,
  type DraftStep,
  type Presenter,
  type StepType,
} from "@/lib/studio/draft";
import type { StepState } from "@/lib/studio/jobs";
import type { SimpleScene } from "@/lib/studio/scene";
import { sceneFromScript } from "@/lib/studio/scene";
import { AvatarChoice } from "./avatar-picker";
import { QuestionEditor } from "./question-editor";
import { SceneEditor } from "./scene-editor";
import { plainOf } from "@/lib/rich-text";
import { Rich } from "../rich";
import { RichField } from "./rich-field";
import { ScreenEditor } from "./screen-editor";
import { ThumbnailPicker } from "./thumbnail-picker";
import { Field, Glyph, IconButton, type GlyphName } from "./ui";
import { uploadVideo } from "./upload";

export const TYPES: Record<StepType, { name: string; text: string; glyph: GlyphName }> = {
  animation: {
    name: "Animated video",
    text: "Cartoon people and pictures explain what you write",
    glyph: "film",
  },
  screen: {
    name: "Product walkthrough",
    text: "Upload screenshots, and show where to click",
    glyph: "screen",
  },
  instructor: {
    name: "Instructor video",
    text: "Sanal, or another HeyGen avatar, speaks to the learner on video",
    glyph: "person",
  },
  video: { name: "Your own video", text: "Upload an MP4 file that you have", glyph: "upload" },
  question: { name: "Question", text: "Check what people have learned", glyph: "question" },
};

const SCRIPTS: Record<StepType, { label: string; hint: string; lines: number }> = {
  animation: {
    label: "What the voice says",
    hint: "Two to six short sentences work best.",
    lines: 4,
  },
  instructor: { label: "What Sanal says", hint: "", lines: 4 },
  screen: { label: "What the voice says", hint: "Say what to click, and why.", lines: 2 },
  video: {
    label: "What happens in the video",
    hint: "Learners can read this, and Ally and Apex answer questions from it.",
    lines: 3,
  },
  question: { label: "Question", hint: "", lines: 2 },
};

const MAKE: Record<StepType, string> = {
  animation: "Make the video",
  instructor: "Make the video",
  screen: "Record the voice",
  question: "Record the voice",
  video: "",
};

/** Claude writes an animated video from a description. */
export type WriteVideo = (
  prompt: string,
) => Promise<
  | { video: { title: string; script: string; scene: SimpleScene }; problem?: undefined }
  | { problem: string; video?: undefined }
>;

type Props = {
  step: DraftStep;
  number: number;
  state: StepState | undefined;
  presenter: Presenter;
  connections: Connections;
  open: boolean;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onChange: (step: DraftStep) => void;
  /** Adds a file to the step as it is when the upload is done. */
  onUpload: (part: object) => void;
  onMove: (by: -1 | 1) => void;
  onCopy: () => void;
  onDelete: () => void;
  onMake: () => void;
  onWrite: WriteVideo;
  /** Uses a video already made in HeyGen. Says what went wrong, or null. */
  onConnect: (link: string) => Promise<string | null>;
};

/** One step of a topic. A click opens it for editing. */
export function StepCard(props: Props) {
  const { step, number, state, open, first, last, onToggle, onMove, onCopy, onDelete } = props;
  const type = TYPES[step.type];
  return (
    <li
      id={step.id}
      className={`scroll-mt-4 rounded-2xl border bg-surface shadow-[0_2px_6px_rgb(13_23_48/0.07)] ${open ? "border-brand" : "border-line hover:border-brand"}`}
    >
      <div className="relative flex items-center gap-3 p-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-accent">
          <Glyph name={type.glyph} className="size-6" />
        </span>
        <h3 className="min-w-0 flex-1 leading-snug">
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="block w-full cursor-pointer rounded-lg text-left after:absolute after:inset-0"
          >
            <span className="block text-sm font-semibold text-muted">
              {number}. {type.name}
            </span>
            <span className="block truncate text-lg font-bold">
              {plainOf(step.title).trim() ? (
                <Rich html={step.title} />
              ) : (
                <span className="text-muted">No title yet</span>
              )}
            </span>
          </button>
        </h3>
        <StepStatus step={step} state={state} />
        <div className="relative z-10 flex max-sm:hidden">
          <IconButton name="up" label="Move up" disabled={first} onClick={() => onMove(-1)} />
          <IconButton name="down" label="Move down" disabled={last} onClick={() => onMove(1)} />
          <IconButton name="copy" label="Copy step" onClick={onCopy} />
          <IconButton name="trash" danger label="Delete step" onClick={onDelete} />
        </div>
      </div>
      {open && <StepEditor {...props} />}
    </li>
  );
}

function StepStatus({ step, state }: { step: DraftStep; state: StepState | undefined }) {
  const missing = unfinished(step);
  const [text, look] = missing
    ? [missing, "bg-[#fff1cc] text-[#6b4a00]"]
    : !state || state.state === "open"
      ? ["Ready to make", "bg-brand-soft text-brand-strong"]
      : state.state === "waiting"
        ? ["Waiting", "bg-brand-soft text-brand-strong"]
        : state.state === "working"
          ? [`Making ${state.progress ? `${state.progress}%` : "…"}`, "bg-brand text-white"]
          : state.state === "failed"
            ? ["Didn't work", "bg-[#ff8a85]/15 text-danger"]
            : ["Done", "bg-[#e0f4e8] text-[#17613a]"];
  return (
    <span
      className={`max-w-32 rounded-full px-3 py-1 text-center text-sm leading-tight font-semibold sm:max-w-64 ${look}`}
    >
      {text}
    </span>
  );
}

function StepEditor(props: Props) {
  const { step, connections, onMake } = props;
  const [own, setOwn] = useState(false);
  // The video is made once the written step is in the draft.
  const makeNext = useRef(false);
  useEffect(() => {
    if (makeNext.current && step.script.trim()) {
      makeNext.current = false;
      onMake();
    }
  }, [step.script, onMake]);
  if (step.type === "animation" && !step.script.trim() && connections.claude && !own) {
    return (
      <Describe
        step={step}
        onWrite={props.onWrite}
        onWritten={(written) => {
          makeNext.current = true;
          props.onChange(written);
        }}
        onOwn={() => setOwn(true)}
      />
    );
  }
  return <StepFields {...props} />;
}

type DescribeProps = {
  step: Extract<DraftStep, { type: "animation" }>;
  onWrite: WriteVideo;
  onWritten: (step: DraftStep) => void;
  onOwn: () => void;
};

/** One place to say what the video is about. Claude writes the words and the picture, and then it is made. */
function Describe({ step, onWrite, onWritten, onOwn }: DescribeProps) {
  const [prompt, setPrompt] = useState(step.wish);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-3 border-t border-line p-4 sm:p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
          const { video, problem } = await onWrite(prompt);
          if (video) {
            onWritten({
              ...step,
              title: step.title.trim() || video.title,
              script: video.script,
              scene: video.scene,
              wish: prompt.trim().slice(0, 600),
            });
          } else setError(problem);
        } catch {
          setError("That didn't work. Check your connection, and try again.");
        }
        setBusy(false);
      }}
    >
      <Field
        label="What is the video about?"
        hint="Claude writes what the voice says and chooses the pictures. Then the video is made, with the voice."
        lines={4}
        max={4000}
        placeholder="For example: why you lock your screen when you leave the front desk, for new staff"
        value={prompt}
        onChange={setPrompt}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn" disabled={busy || prompt.trim().length < 10}>
          {busy ? "Claude is writing…" : "Create the video"}
        </button>
        <button type="button" className="cursor-pointer font-semibold text-accent" onClick={onOwn}>
          Write it myself
        </button>
      </div>
      <p role="status" className={error ? "text-danger" : "text-muted"}>
        {error ?? (busy ? "This takes about half a minute." : "")}
      </p>
    </form>
  );
}

function StepFields(props: Props) {
  const { step, state, presenter, connections, first, last } = props;
  const { onChange, onUpload, onMove, onCopy, onDelete, onMake } = props;
  const { label, hint, lines } = SCRIPTS[step.type];
  const seconds = secondsOf(step.script);
  const spoken = step.type !== "video";
  const { host } = PRESENTERS[presenter];
  return (
    <div className="space-y-5 border-t border-line p-4 sm:p-5">
      <RichField
        label="Title"
        hint="Shift+Enter starts a new line."
        max={80}
        value={[step.title]}
        onChange={([title = ""]) => onChange({ ...step, title })}
      />
      {step.type === "screen" && (
        <ScreenEditor step={step} onChange={onChange} onUpload={onUpload} />
      )}
      {step.type === "video" && <VideoEditor step={step} onUpload={onUpload} />}
      {step.type === "instructor" && connections.heygenVideo && (
        <fieldset>
          <legend className="mb-2 font-semibold">Avatar</legend>
          <AvatarChoice avatar={step.avatar} onChange={(avatar) => onChange({ ...step, avatar })} />
        </fieldset>
      )}
      <Field
        label={
          step.type === "instructor" && step.avatar?.voice ? `What ${step.avatar.name} says` : label
        }
        lines={lines}
        max={SCRIPT_MAX}
        value={step.script}
        onChange={(script) => onChange({ ...step, script })}
        hint={[hint, spoken && seconds > 0 && `About ${seconds} seconds.`]
          .filter(Boolean)
          .join(" ")}
      />
      {step.type === "instructor" && (
        <RichField
          label={`Words next to ${step.avatar?.voice ? step.avatar.name : "Sanal"} (optional)`}
          hint="Enter starts a new point, six at most. Shift+Enter starts a new line in the same point."
          max={160}
          points={6}
          value={step.bullets}
          onChange={(bullets) => onChange({ ...step, bullets })}
        />
      )}
      {step.type === "question" && <QuestionEditor step={step} onChange={onChange} />}
      {step.type === "animation" &&
        (step.scene ? (
          <fieldset>
            <legend className="mb-2 font-semibold">What people see</legend>
            <SceneEditor
              scene={step.scene}
              host={host}
              onChange={(scene) => onChange({ ...step, scene })}
            />
            {connections.claude && (
              <button
                type="button"
                className="mt-3 cursor-pointer font-semibold text-accent"
                onClick={() => onChange({ ...step, scene: null })}
              >
                Let Claude choose the picture
              </button>
            )}
          </fieldset>
        ) : (
          <div className="space-y-3 rounded-xl bg-canvas p-4">
            <p>
              <strong>What people see:</strong>{" "}
              {connections.claude
                ? "Claude chooses it from your words."
                : "Pictures are chosen from your words. You can change them before you make the video."}
            </p>
            {connections.claude && (
              <Field
                label="What would you like to see? (optional)"
                max={600}
                lines={2}
                placeholder="For example: a nurse at the front desk who covers the screen"
                value={step.wish}
                onChange={(wish) => onChange({ ...step, wish })}
              />
            )}
            <button
              type="button"
              className="btn-quiet"
              disabled={!step.script.trim()}
              onClick={() =>
                onChange({ ...step, scene: state?.scene ?? sceneFromScript(step.script, host) })
              }
            >
              {state?.scene ? "Change the picture" : "Choose the pictures myself"}
            </button>
          </div>
        ))}

      {spoken && (
        <Result
          step={step}
          state={state}
          paid={step.type === "instructor" || presenter === "sanal"}
          onMake={onMake}
          onThumbnail={(thumbnail) => onUpload({ thumbnail })}
          onAgain={
            step.type === "instructor" ||
            (step.type === "animation" && !step.scene && connections.claude)
              ? () => onChange({ ...step, take: (step.take + 1) % 100 })
              : null
          }
        />
      )}

      {step.type === "instructor" && state?.state !== "ready" && (
        <ConnectHeyGen onConnect={props.onConnect} />
      )}

      <div className="-mb-1 flex justify-end sm:hidden">
        <IconButton name="up" label="Move up" disabled={first} onClick={() => onMove(-1)} />
        <IconButton name="down" label="Move down" disabled={last} onClick={() => onMove(1)} />
        <IconButton name="copy" label="Copy step" onClick={onCopy} />
        <IconButton name="trash" danger label="Delete step" onClick={onDelete} />
      </div>
    </div>
  );
}

type ResultProps = {
  step: DraftStep;
  state: StepState | undefined;
  paid: boolean;
  onMake: () => void;
  onAgain: (() => void) | null;
  onThumbnail: React.ComponentProps<typeof ThumbnailPicker>["onChange"];
};

/** Takes a video HeyGen finished after Elevate stopped waiting for it. */
function ConnectHeyGen({ onConnect }: { onConnect: Props["onConnect"] }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <details className="max-w-2xl text-sm">
      <summary className="cursor-pointer font-semibold text-accent">
        Already made in HeyGen? Use that video
      </summary>
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setProblem(null);
          const wrong = await onConnect(link.trim());
          setBusy(false);
          setProblem(wrong);
          if (!wrong) setLink("");
        }}
      >
        <input
          className="field min-w-0 flex-1 py-1.5 text-sm"
          maxLength={500}
          aria-label="HeyGen video link or ID"
          placeholder="https://app.heygen.com/videos/…"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
        <button type="submit" className="btn" disabled={busy || !link.trim()}>
          {busy ? "Getting it…" : "Use this video"}
        </button>
      </form>
      <p role="status" className={problem ? "mt-1 text-danger" : "mt-1 text-muted"}>
        {problem ??
          (busy
            ? "Downloading the video from HeyGen. This is free."
            : "Paste the link from HeyGen's video page. It must have these words.")}
      </p>
    </details>
  );
}

/** The video or recording, or the button that makes it. */
function Result({ step, state, paid, onMake, onAgain, onThumbnail }: ResultProps) {
  const missing = unfinished(step);
  const busy = state?.state === "waiting" || state?.state === "working";
  // A copied training can have a recording of the instructor instead of a video.
  const film =
    (step.type === "animation" || step.type === "instructor") && !!state?.file?.endsWith(".mp4");
  if (!missing && state?.state === "ready" && state.file) {
    return (
      <div className="space-y-2">
        {film ? (
          <video
            key={state.file}
            controls
            preload="metadata"
            aria-label={`Video: ${plainOf(step.title)}`}
            src={`/api/media/${state.file}`}
            className="aspect-video w-full max-w-2xl rounded-xl bg-night"
          />
        ) : (
          // The recording of a copied training's instructor, instead of a video.
          <audio
            key={state.file}
            controls
            preload="none"
            aria-label={`Voice: ${plainOf(step.title)}`}
            src={`/api/media/${state.file}`}
            className="w-full max-w-lg"
          />
        )}
        {film && (step.type === "animation" || step.type === "instructor") && (
          <div className="max-w-2xl">
            <ThumbnailPicker
              video={state.file}
              title={plainOf(step.title)}
              thumbnail={thumbnailOf(step, state.file)}
              onChange={onThumbnail}
            />
          </div>
        )}
        <p className="text-sm text-muted">
          Change the words{step.type === "animation" && " or pictures"} above to make a new one.
          {onAgain && (
            <>
              {" Or "}
              <button
                type="button"
                className="cursor-pointer font-semibold text-accent"
                onClick={onAgain}
              >
                try another version
              </button>
              .
            </>
          )}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" className="btn" disabled={!!missing || busy} onClick={onMake}>
        {busy ? "Being made…" : state?.state === "failed" ? "Try again" : MAKE[step.type]}
      </button>
      {busy ? (
        <progress
          className="progress max-w-60"
          aria-label="Progress"
          max={100}
          value={state?.progress ?? 0}
        />
      ) : (
        <p
          role="status"
          className={state?.state === "failed" && !missing ? "text-danger" : "text-muted"}
        >
          {missing
            ? `${missing}.`
            : state?.state === "failed"
              ? state.error
              : paid
                ? "This uses HeyGen credit."
                : film
                  ? "Takes about a minute or two. You can go on working."
                  : "Takes a few seconds."}
        </p>
      )}
    </div>
  );
}

type VideoStep = Extract<DraftStep, { type: "video" }>;

function VideoEditor({
  step,
  onUpload,
}: {
  step: VideoStep;
  onUpload: (part: Partial<Pick<VideoStep, "video" | "thumbnail">>) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The video that doesn't have the shape of the learners' frame. */
  const [narrow, setNarrow] = useState<string | null>(null);

  async function use(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onUpload({ video: await uploadVideo(file) });
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }

  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void use(event.dataTransfer.files[0]);
      }}
    >
      {step.video && (
        <video
          key={step.video.name}
          controls
          preload="metadata"
          aria-label={`Video: ${plainOf(step.title)}`}
          src={`/api/media/${step.video.name}`}
          onLoadedMetadata={({ currentTarget: { videoWidth, videoHeight } }) => {
            const off = Math.abs(videoWidth / videoHeight / (16 / 9) - 1) > 0.02;
            setNarrow(off ? step.video!.name : null);
          }}
          className="mb-2 aspect-video w-full max-w-2xl rounded-xl bg-night"
        />
      )}
      {step.video && (
        <div className="mb-3 max-w-2xl">
          <ThumbnailPicker
            video={step.video.name}
            title={plainOf(step.title)}
            thumbnail={thumbnailOf(step, step.video.name)}
            onChange={(thumbnail) => onUpload({ thumbnail })}
          />
        </div>
      )}
      {step.video && narrow === step.video.name && (
        <p className="mb-2 rounded-xl bg-[#e3c878]/15 px-4 py-2">
          This video isn&apos;t widescreen (16:9), so there will be empty space beside it. Export it
          as 1920 × 1080 to fill the whole frame.
        </p>
      )}
      <label
        className={
          step.video
            ? "relative cursor-pointer font-semibold text-accent focus-within:outline-2"
            : "relative grid min-h-40 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-field bg-canvas p-6 text-center focus-within:outline-2 hover:border-brand"
        }
      >
        {step.video ? (
          busy ? (
            "Uploading…"
          ) : (
            "Another video"
          )
        ) : (
          <span>
            <Glyph name="upload" className="mx-auto mb-2 size-8 text-accent" />
            <strong className="block">
              {busy ? "Uploading…" : "Drop an MP4 video here, or click to choose"}
            </strong>
            <span className="text-sm text-muted">
              Use test data only. Don&apos;t upload videos with real members or patients.
            </span>
          </span>
        )}
        <input
          type="file"
          accept="video/mp4"
          className="sr-only"
          onChange={(event) => {
            void use(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
