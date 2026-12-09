"use client";

import { useEffect, useRef, useState } from "react";
import type { Thumbnail } from "@/lib/studio/draft";
import { Dialog, Glyph } from "./ui";
import { uploadPicture } from "./upload";

type Props = {
  /** The stored MP4. */
  video: string;
  title: string;
  /** The picture chosen for this video, if any. */
  thumbnail: Thumbnail | null;
  /** A new picture, or undefined for the video's first picture. */
  onChange: (thumbnail: Thumbnail | undefined) => void;
};

/** How many pictures the strip offers to choose from. */
const STRIP = 8;

const timeOf = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Draws what a video shows now. */
function frameOf(video: HTMLVideoElement, width = video.videoWidth) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
  canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Waits until the video shows the picture at this time. */
const seek = (video: HTMLVideoElement, seconds: number) =>
  new Promise<void>((done) => {
    const ready = () => {
      video.removeEventListener("seeked", ready);
      done();
    };
    video.addEventListener("seeked", ready);
    video.currentTime = seconds;
  });

/**
 * The picture learners see in the Learning Studio before the video plays. The author chooses a moment of the video:
 * from a strip of pictures, or exactly, with the slider.
 */
export function ThumbnailPicker({ video, title, thumbnail, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const src = `/api/media/${video}`;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas/60 p-3">
      <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-night">
        {thumbnail ? (
          // The media route needs the admin's cookies, which Next's image optimizer doesn't send.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/${thumbnail.name}`} alt="" className="size-full object-cover" />
        ) : (
          <video
            src={`${src}#t=0.1`}
            preload="metadata"
            muted
            tabIndex={-1}
            aria-hidden="true"
            className="size-full object-cover"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Thumbnail</p>
        <p className="text-sm text-muted">
          {thumbnail
            ? `Learners see the picture at ${timeOf(thumbnail.ms)} before the video plays.`
            : "Learners see the first picture of the video before it plays."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-quiet gap-2" onClick={() => setOpen(true)}>
          <Glyph name="pencil" className="size-4" />
          {thumbnail ? "Change" : "Choose a thumbnail"}
        </button>
        {thumbnail && (
          <button
            type="button"
            className="min-h-11 cursor-pointer rounded-lg px-3 font-semibold text-muted hover:bg-line/50"
            onClick={() => onChange(undefined)}
          >
            Use the first picture
          </button>
        )}
      </div>
      {open && (
        <Dialog title="Choose the thumbnail" onClose={() => setOpen(false)} wide>
          <Chooser
            src={src}
            video={video}
            title={title}
            startMs={thumbnail?.ms ?? 0}
            onChosen={(chosen) => {
              onChange(chosen);
              setOpen(false);
            }}
            onCancel={() => setOpen(false)}
          />
        </Dialog>
      )}
    </div>
  );
}

function Chooser({
  src,
  video,
  title,
  startMs,
  onChosen,
  onCancel,
}: {
  src: string;
  video: string;
  title: string;
  startMs: number;
  onChosen: (thumbnail: Thumbnail) => void;
  onCancel: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [at, setAt] = useState(startMs / 1000);
  const [strip, setStrip] = useState<{ seconds: number; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A strip of pictures across the video, drawn from a second, hidden copy of it.
  useEffect(() => {
    if (!duration) return;
    let stopped = false;
    const copy = document.createElement("video");
    copy.muted = true;
    copy.preload = "auto";
    copy.src = src;
    void (async () => {
      await new Promise((done) => copy.addEventListener("loadeddata", done, { once: true }));
      const pictures: { seconds: number; url: string }[] = [];
      for (let i = 0; i < STRIP && !stopped; i++) {
        const seconds = Math.min(duration - 0.05, (duration * (i + 0.5)) / STRIP);
        await seek(copy, seconds);
        pictures.push({ seconds, url: frameOf(copy, 240).toDataURL("image/jpeg", 0.7) });
        if (!stopped) setStrip([...pictures]);
      }
    })();
    return () => {
      stopped = true;
      copy.removeAttribute("src");
      copy.load();
    };
  }, [src, duration]);

  const go = (seconds: number) => {
    setAt(seconds);
    if (player.current) player.current.currentTime = seconds;
  };

  async function choose() {
    const element = player.current;
    if (!element || element.readyState < 2) return;
    setBusy(true);
    setError(null);
    try {
      element.pause();
      const blob = await new Promise<Blob | null>((done) =>
        frameOf(element).toBlob(done, "image/png"),
      );
      if (!blob) throw new Error("This picture couldn't be taken. Try another moment.");
      const { name } = await uploadPicture(
        new File([blob], "thumbnail.png", { type: "image/png" }),
      );
      onChosen({ name, ms: Math.round(element.currentTime * 1000), of: video });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="text-ink">
      <p className="mb-3 text-muted">
        Learners see this picture in the Learning Studio until they play the video. Choose a picture
        below, or move the slider to the exact moment.
      </p>
      <video
        ref={player}
        src={src}
        preload="auto"
        muted
        playsInline
        aria-label={`Video: ${title}`}
        className="aspect-video w-full rounded-xl bg-night"
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          setDuration(video.duration);
          video.currentTime = Math.min(startMs / 1000, video.duration);
        }}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          aria-label="Play or pause"
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-soft text-accent hover:bg-brand hover:text-white"
          onClick={() => {
            const element = player.current;
            if (element) void (element.paused ? element.play() : element.pause());
          }}
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path d="M8 5v14l11-7z" fill="currentColor" />
          </svg>
        </button>
        <input
          type="range"
          aria-label="Moment of the video"
          min={0}
          max={duration || 1}
          step={0.04}
          value={at}
          onChange={(event) => go(Number(event.target.value))}
          className="min-w-0 flex-1 accent-brand"
        />
        <span className="w-24 shrink-0 text-right text-sm text-muted tabular-nums">
          {timeOf(at * 1000)} / {timeOf(duration * 1000)}
        </span>
      </div>

      <ul
        className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8"
        aria-label="Pictures to choose from"
      >
        {Array.from({ length: STRIP }, (_, i) => {
          const picture = strip[i];
          const near = picture && Math.abs(picture.seconds - at) < duration / STRIP / 2;
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!picture}
                aria-label={
                  picture ? `The picture at ${timeOf(picture.seconds * 1000)}` : undefined
                }
                aria-pressed={near || undefined}
                onClick={() => picture && go(picture.seconds)}
                className={`block aspect-video w-full cursor-pointer overflow-hidden rounded-md bg-night ring-offset-2 ${
                  near ? "ring-3 ring-brand" : "hover:ring-2 hover:ring-brand/50"
                } ${picture ? "" : "animate-pulse"}`}
              >
                {picture && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={picture.url} alt="" className="size-full object-cover" />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={busy || !duration} onClick={choose}>
          {busy ? "Saving…" : `Use the picture at ${timeOf(at * 1000)}`}
        </button>
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
