"use client";

import { useRef, useState } from "react";
import type { DraftStep } from "@/lib/studio/draft";
import { uploadPicture } from "./upload";
import { Glyph } from "./ui";

type Screen = Extract<DraftStep, { type: "screen" }>;
type Target = NonNullable<Screen["target"]>;

const between = (value: number) => Math.max(0, Math.min(1, value));
const round = (value: number) => Math.round(value * 10_000) / 10_000;

/** A screenshot, on which the author marks the place to click by drawing a box around it. */
export function ScreenEditor({
  step,
  onChange,
  onUpload,
}: {
  step: Screen;
  onChange: (step: Screen) => void;
  /** Changes only this, because the author can go on writing during an upload. */
  onUpload: (part: Pick<Screen, "image" | "target">) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawing, setDrawing] = useState<{ from: [number, number]; target: Target } | null>(null);
  const picture = useRef<HTMLDivElement>(null);

  async function use(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      // The place is probably somewhere else on another screen.
      onUpload({ image: await uploadPicture(file), target: null });
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }

  const at = (event: React.PointerEvent): [number, number] => {
    const box = picture.current!.getBoundingClientRect();
    return [
      between((event.clientX - box.left) / box.width),
      between((event.clientY - box.top) / box.height),
    ];
  };
  const target = drawing?.target ?? step.target;

  const file = (
    <input
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="sr-only"
      onChange={(event) => {
        void use(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );

  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void use(event.dataTransfer.files[0]);
      }}
      onPaste={(event) => {
        const pasted = event.clipboardData.files[0];
        if (pasted) void use(pasted);
      }}
    >
      {step.image ? (
        <>
          <div
            ref={picture}
            className="relative cursor-crosshair touch-none overflow-hidden rounded-xl border border-line select-none"
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              const [x, y] = at(event);
              setDrawing({ from: [x, y], target: [x, y, x, y] });
            }}
            onPointerMove={(event) => {
              if (!drawing) return;
              const [x, y] = at(event);
              const [a, b] = drawing.from;
              setDrawing({
                ...drawing,
                target: [Math.min(a, x), Math.min(b, y), Math.max(a, x), Math.max(b, y)],
              });
            }}
            onPointerUp={() => {
              if (!drawing) return;
              const [left, top, right, bottom] = drawing.target;
              // A click without moving isn't a box.
              if (right - left > 0.005 && bottom - top > 0.005) {
                onChange({ ...step, target: drawing.target.map(round) as Target });
              }
              setDrawing(null);
            }}
            onPointerCancel={() => setDrawing(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/media/${step.image.name}`}
              width={step.image.width}
              height={step.image.height}
              alt="Screenshot of this step"
              draggable={false}
              className="block h-auto w-full"
            />
            {target && (
              <div
                className="pointer-events-none absolute rounded-sm border-3 border-[#e8352b] bg-[#e8352b]/12 shadow-[0_0_0_2px_white]"
                style={{
                  left: `${target[0] * 100}%`,
                  top: `${target[1] * 100}%`,
                  width: `${(target[2] - target[0]) * 100}%`,
                  height: `${(target[3] - target[1]) * 100}%`,
                }}
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <p
              className={`mr-auto ${step.target ? "text-muted" : "font-semibold text-brand-strong"}`}
            >
              {step.target
                ? "Draw again to change the box."
                : "Draw a box around the button or field that this step is about."}
            </p>
            {step.target && (
              <button
                type="button"
                className="cursor-pointer font-semibold text-accent"
                onClick={() => onChange({ ...step, target: null })}
              >
                Remove the box
              </button>
            )}
            <label className="relative cursor-pointer font-semibold text-accent focus-within:outline-2">
              {busy ? "Uploading…" : "Another screenshot"}
              {file}
            </label>
          </div>
        </>
      ) : (
        <label className="relative grid min-h-48 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-field bg-canvas p-6 text-center focus-within:outline-2 hover:border-brand">
          <span>
            <Glyph name="upload" className="mx-auto mb-2 size-8 text-accent" />
            <strong className="block">
              {busy ? "Uploading…" : "Drop a screenshot here, or click to choose"}
            </strong>
            <span className="text-sm text-muted">
              Use test data only. Don&apos;t upload screens with real members, patients or staff.
            </span>
          </span>
          {file}
        </label>
      )}
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}
      <label className="mt-3 flex w-fit cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          className="size-5 accent-brand"
          checked={step.click}
          onChange={(event) => onChange({ ...step, click: event.target.checked })}
        />
        The learner has to click here in &ldquo;Try it&rdquo;
      </label>
    </div>
  );
}
