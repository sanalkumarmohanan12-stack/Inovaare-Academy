"use client";

import { useEffect, useRef, useState } from "react";
import { Diagram, mentions } from "./diagram";
import { fitScreenshot, zoomTo, type Step } from "./geometry";
import { Portrait, type Instructor } from "./portrait";
import styles from "./player.module.css";

/** Clicks this close to the target count, so that small buttons work with a finger. */
const NEAR = 12;

type Props = {
  step: Step;
  instructor: Instructor;
  /** Plays the narration. It is only visible on a card with a video. */
  media: React.ComponentProps<"video">;
  role: string | null;
  speaking: boolean;
  /** How much of the narration has been heard, or null to show everything at once. */
  heard: number | null;
  /** Dims everything but the target, and moves in on it. */
  focus: boolean;
  /** Shows the mouse pointer on its way to the target. */
  pointer: boolean;
  /** The target was clicked. */
  pressed: boolean;
  /** The learner clicked the screenshot. Leave it out if they don't have to. */
  onTry?: (hit: boolean) => void;
  /** The video after this one, to load it early. */
  next?: string | null;
  children?: React.ReactNode;
};

export function Stage(props: Props) {
  const { step, media, next, children } = props;
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  // From scene to scene, the last picture stays until the next video is there, and then it fades.
  const keep = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget;
    const canvas = last.current;
    if (step.layout !== "SCENE" || !canvas || video.readyState < 2) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
  };
  const hold = (on: boolean) => last.current?.toggleAttribute("data-held", on);

  return (
    <div ref={ref} className={styles.stage} data-card={step.screenshot ? undefined : step.layout}>
      {step.screenshot ? (
        size.width > 0 && <Screenshot {...props} shot={step.screenshot} size={size} />
      ) : (
        // A scene is all video.
        step.layout !== "SCENE" && <Card key={step.id} {...props} />
      )}
      {/* Always the same element, see useNarration. The caption below the stage has the same words. */}
      <video
        {...media}
        tabIndex={-1}
        aria-hidden="true"
        className={styles.video}
        data-shown={step.video && !step.screenshot ? step.layout : undefined}
        data-full={step.bullets.length === 0 ? "" : undefined}
        onTimeUpdate={(event) => {
          keep(event);
          media.onTimeUpdate?.(event);
        }}
        onEnded={(event) => {
          keep(event);
          media.onEnded?.(event);
        }}
        onEmptied={() => hold(true)}
        onLoadedData={() => hold(false)}
        onError={(event) => {
          hold(false);
          media.onError?.(event);
        }}
      />
      {step.layout === "SCENE" && <canvas ref={last} aria-hidden="true" className={styles.last} />}
      {next && <video key={next} src={next} preload="auto" muted hidden />}
      {children}
    </div>
  );
}

function Card({ step, instructor, role, speaking, heard }: Props) {
  if (step.layout !== "POINTS") {
    return (
      <div className={styles.diagram} data-layout={step.layout}>
        <div className={styles.heading}>
          <div>
            <Portrait instructor={instructor} speaking={speaking} />
          </div>
          <h2>{step.title}</h2>
        </div>
        <Diagram step={step} heard={heard} />
      </div>
    );
  }
  const times = mentions(step);
  return (
    <div
      className={styles.card}
      data-video={step.video ? (step.bullets.length > 0 ? "side" : "full") : undefined}
    >
      <div className={styles.presenter}>
        {!step.video && (
          <>
            <Portrait instructor={instructor} speaking={speaking} />
            <p className={styles.name}>{instructor.name}</p>
          </>
        )}
      </div>
      <div className="min-w-0">
        {role && <p className={styles.role}>{role}</p>}
        <h2 className={styles.cardTitle}>{step.title}</h2>
        {step.note && <p className={styles.cardNote}>{step.note}</p>}
        {step.bullets.length > 0 && (
          <ul className={styles.points}>
            {step.bullets.map((point, i) => (
              <li
                key={point}
                data-shown={heard === null || heard >= times[i] - 0.03 ? "" : undefined}
              >
                {point}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Screenshot({
  step,
  shot,
  size,
  focus,
  pointer,
  pressed,
  onTry,
}: Props & { shot: NonNullable<Step["screenshot"]>; size: { width: number; height: number } }) {
  const picture = useRef<HTMLDivElement>(null);
  const [miss, setMiss] = useState<{ key: number; x: number; y: number } | null>(null);
  const { target } = step;
  const fit = fitScreenshot(shot, size);
  const view = focus && target ? zoomTo(target, fit, size) : { zoom: 1, x: fit.x, y: fit.y };

  const centre = target && {
    x: view.x + view.zoom * fit.width * ((target[0] + target[2]) / 2),
    y: view.y + view.zoom * fit.height * ((target[1] + target[3]) / 2),
  };

  function tryClick(event: React.MouseEvent) {
    if (!onTry || !target) return;
    const box = picture.current!.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const hit =
      x >= target[0] * box.width - NEAR &&
      x <= target[2] * box.width + NEAR &&
      y >= target[1] * box.height - NEAR &&
      y <= target[3] * box.height + NEAR;
    if (!hit) {
      setMiss({ key: Date.now(), x: x / view.zoom, y: y / view.zoom });
    }
    onTry(hit);
  }

  return (
    <>
      <div
        ref={picture}
        className={styles.picture}
        data-try={onTry ? "" : undefined}
        style={{
          width: fit.width,
          height: fit.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          // Lines keep their thickness however far in we are.
          ["--px" as string]: `${1 / view.zoom}px`,
        }}
        onClick={tryClick}
      >
        {/* The media route needs the learner's cookies, which Next's image optimizer doesn't send. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={shot.src} src={shot.src} alt={`Screenshot: ${step.title}`} draggable={false} />
        {target && (
          <div
            key={step.id}
            className={styles.target}
            data-shown={focus ? "" : undefined}
            data-pressed={pressed ? "" : undefined}
            style={{
              left: `${target[0] * 100}%`,
              top: `${target[1] * 100}%`,
              width: `${(target[2] - target[0]) * 100}%`,
              height: `${(target[3] - target[1]) * 100}%`,
            }}
          />
        )}
        {miss && onTry && (
          <span
            key={miss.key}
            className={styles.miss}
            style={{ left: miss.x, top: miss.y }}
            onAnimationEnd={() => setMiss(null)}
          />
        )}
      </div>
      {centre && pressed && (
        <span className={styles.ripple} style={{ left: centre.x, top: centre.y }} />
      )}
      {pointer && centre && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={styles.pointer}
          data-pressed={pressed ? "" : undefined}
          style={{
            transform: focus
              ? `translate(${centre.x}px, ${centre.y}px)`
              : `translate(${size.width * 0.6}px, ${size.height * 0.85}px)`,
          }}
        >
          <path d="M3 2v17l4.6-4.2 2.9 6.6 3.2-1.4-2.9-6.4 6.2-.5Z" />
        </svg>
      )}
    </>
  );
}
