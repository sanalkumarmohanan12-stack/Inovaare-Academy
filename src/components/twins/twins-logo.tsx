"use client";

import { useEffect, useId, useRef } from "react";
import { startFeelings, type TalkPhase } from "./twins-feelings";

/** What a twins logo can be told to feel or do (twins-feelings.ts). */
export type Feelings = ReturnType<typeof startFeelings>;
import styles from "./twins.module.css";

/** The two peaks of the logo, as the twins: Ally on the left, Apex on the right, in logo units. */
const ALLY = "M0 1069 641 128 1282 1066H1094L644 410 190 1069Z";
const APEX = "M422 941 1063 0 1704 938H1538L1066 282 612 941Z";
/** Slices behind each face, which make the peaks look thick. */
const DEPTH = 14;

type Face = {
  eyes: [number, number][];
  r: number;
  mouth: [number, number];
  width: number;
  /** Which eye faces the other twin. */
  near: 0 | 1;
  /** Where their hearts, sparkles and thoughts appear, beside the head. */
  fx: [number, number];
  /** The arm that comes out to wave: from the side of the body to the hand. */
  arm: [from: [number, number], hand: [number, number]];
};
const ALLY_FACE: Face = {
  eyes: [
    [595, 302],
    [689, 302],
  ],
  r: 38,
  mouth: [642, 362],
  width: 34,
  near: 1,
  fx: [450, 150],
  arm: [
    [390, 560],
    [235, 430],
  ],
};
const APEX_FACE: Face = {
  eyes: [
    [1020, 162],
    [1106, 162],
  ],
  r: 35,
  mouth: [1063, 222],
  width: 30,
  near: 0,
  fx: [1240, -30],
  arm: [
    [1320, 440],
    [1475, 310],
  ],
};

const HEART = "M0 22C-36-6-42-36-22-48C-10-55 0-46 0-36C0-46 10-55 22-48C42-36 36-6 0 22Z";
const SPARKLE = "M0-34L8-8 34 0 8 8 0 34-8 8-34 0-8-8Z";
/** A little mitten, pointing up from its wrist at 0 0, and its thumb. */
const MITTEN = "M-40 0V-72Q-40-118 0-118Q40-118 40-72V0Q40 14 26 14H-26Q-40 14-40 0Z";
const THUMB = "M-34-30Q-70-40-66-74Q-62-92-44-82";
/** Says hello once a visit, when the logo first shows in the app. */
const GREETED = "elevate-twins-greeted";

/**
 * Elevate's logo: the twins Ally and Apex, who are the two peaks of the Inovaare logo. They walk in
 * from either side and join into the logo, with a flash of light where they meet. Their eyes
 * follow the mouse, or the field being filled in, and they show how they feel (twins-feelings.ts):
 * curious, happy, winking, surprised, fond, proud, sleepy, shy, sympathetic or celebrating.
 */
export function TwinsLogo({
  className = "",
  phase = "idle",
  still = false,
  quiet = false,
  onFeelings,
}: {
  className?: string;
  /** Where a conversation with them is, when they are the guides in the corner. */
  phase?: TalkPhase;
  /** Already together, without walking in. */
  still?: boolean;
  /** Doesn't say hello by itself when it first shows. */
  quiet?: boolean;
  /** Gets what the twins can be told to feel or do, once they are ready. */
  onFeelings?: (feelings: Feelings) => void;
}) {
  const root = useRef<SVGSVGElement>(null);
  const feelings = useRef<ReturnType<typeof startFeelings>>(null);
  const id = useId();

  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    let frame = 0;
    let field: Element | null = null;

    /** Looks towards a point on the page. */
    function lookAt(x: number, y: number) {
      if (!svg) return;
      const box = svg.getBoundingClientRect();
      const dx = (x - (box.left + box.width / 2)) / (window.innerWidth / 2);
      const dy = (y - (box.top + box.height * 0.3)) / (window.innerHeight / 2);
      const clamp = (n: number) => Math.max(-1, Math.min(1, n)).toFixed(3);
      svg.style.setProperty("--lx", clamp(dx * 1.6));
      svg.style.setProperty("--ly", clamp(dy * 1.6));
    }
    function onPointer(event: PointerEvent) {
      if (field || event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => lookAt(event.clientX, event.clientY));
    }
    /** While a field is being filled in, they look at it. */
    function onFocus() {
      requestAnimationFrame(() => {
        const active = document.activeElement;
        field =
          active instanceof HTMLInputElement && !active.autocomplete.includes("password")
            ? active
            : null;
        if (field) {
          const box = field.getBoundingClientRect();
          lookAt(box.left + box.width / 2, box.top + box.height / 2);
        }
      });
    }

    feelings.current = startFeelings(svg);
    let hello = 0;
    onFeelings?.(feelings.current);
    if (still && !quiet && !sessionStorage.getItem(GREETED)) {
      sessionStorage.setItem(GREETED, "1");
      hello = window.setTimeout(() => feelings.current?.cue("hello"), 900);
    }
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      window.clearTimeout(hello);
      feelings.current?.stop();
      feelings.current = null;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
    };
    // Only when the logo first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the feelings have started, so the first phase reaches them too.
  useEffect(() => feelings.current?.talk(phase), [phase]);

  return (
    <svg
      ref={root}
      aria-hidden="true"
      viewBox="-80 -170 1864 1330"
      className={`${styles.twins} ${still ? styles.still : ""} ${className}`}
    >
      <defs>
        <linearGradient
          id={`${id}face`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="0"
          y1="0"
          y2="1069"
        >
          <stop offset="0" stopColor="#ff8a83" />
          <stop offset="0.42" stopColor="#f0393c" />
          <stop offset="1" stopColor="#d6232c" />
        </linearGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset="0" stopColor="#5fe3fb" stopOpacity="0.85" />
          <stop offset="1" stopColor="#5fe3fb" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}shadow`}>
          <stop offset="0" stopColor="#01061c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#01061c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="860"
        cy="1080"
        rx="900"
        ry="54"
        fill={`url(#${id}shadow)`}
        className={styles.shadow}
      />
      <Twin name="apex" shape={APEX} face={APEX_FACE} fill={`url(#${id}face)`}>
        <circle className={styles.halo} cx="1063" cy="-42" r="110" fill={`url(#${id}glow)`} />
        <circle className={styles.orb} cx="1063" cy="-42" r="27" />
      </Twin>
      <Twin name="ally" shape={ALLY} face={ALLY_FACE} fill={`url(#${id}face)`} />
      {/* Light where their legs cross, as they join into the logo. */}
      <g className={styles.flash}>
        <circle cx="810" cy="380" r="230" fill={`url(#${id}glow)`} />
        <circle cx="810" cy="380" r="70" className={styles.ring} />
      </g>
    </svg>
  );
}

function Twin({
  name,
  shape,
  face,
  fill,
  children,
}: {
  name: "ally" | "apex";
  shape: string;
  face: Face;
  fill: string;
  children?: React.ReactNode;
}) {
  const { eyes, r, mouth, width: w, near, fx, arm } = face;
  const [mx, my] = mouth;
  const [[ax, ay], [hx, hy]] = arm;
  return (
    <g data-twin={name} data-feel="calm" className={`${styles.enter} ${styles[name]}`}>
      <g className={styles.step}>
        <g className={styles.bob}>
          <g className={styles.act}>
            {/* The arm and hand that come out to wave hello. */}
            <g className={styles.arm}>
              <path d={`M${ax} ${ay}L${hx} ${hy}`} className={styles.limb} />
              <g transform={`translate(${hx} ${hy}) rotate(${name === "ally" ? -18 : 18})`}>
                <g className={styles.hand}>
                  <path d={MITTEN} />
                  <path d={THUMB} className={styles.thumb} />
                </g>
              </g>
            </g>
            {Array.from({ length: DEPTH }, (_, i) => DEPTH - i).map((i) => (
              <path
                key={i}
                d={shape}
                className={styles.layer}
                style={{ "--i": i, fill: side(i / DEPTH) } as React.CSSProperties}
              />
            ))}
            <path d={shape} fill={fill} className={styles.face} />
            {eyes.map(([x, y], n) => {
              const which = `${n === 0 ? styles.left : styles.right} ${n === near ? styles.near : ""}`;
              return (
                <g key={n}>
                  <ellipse
                    cx={x + (n === 0 ? -10 : 10)}
                    cy={y + r * 1.3}
                    rx={r * 0.62}
                    ry={r * 0.32}
                    className={styles.blush}
                  />
                  <g className={`${styles.eye} ${which}`}>
                    <circle cx={x} cy={y} r={r} className={styles.white} />
                    <g className={styles.pupil}>
                      <circle cx={x} cy={y} r={r * 0.54} className={styles.iris} />
                      <circle cx={x + r * 0.18} cy={y - r * 0.2} r={r * 0.17} fill="#fff" />
                    </g>
                  </g>
                  {/* Closed in a smile: ^ */}
                  <path
                    d={`M${x - r * 0.8} ${y + r * 0.25}Q${x} ${y - r * 0.8} ${x + r * 0.8} ${y + r * 0.25}`}
                    className={`${styles.arc} ${which}`}
                  />
                  <path
                    d={`M${x - r * 0.75} ${y - r * 1.45}Q${x} ${y - r * 1.85} ${x + r * 0.75} ${y - r * 1.45}`}
                    className={`${styles.brow} ${which}`}
                  />
                </g>
              );
            })}
            {/* The mouths: one shows at a time. */}
            <path
              d={`M${mx - w} ${my}Q${mx} ${my + w * 0.9} ${mx + w} ${my}`}
              className={`${styles.mouth} ${styles.smile}`}
            />
            <path
              d={`M${mx - w * 0.6} ${my + 2}Q${mx} ${my + w * 0.5} ${mx + w * 0.6} ${my + 2}`}
              className={`${styles.mouth} ${styles.small}`}
            />
            <g className={`${styles.mouth} ${styles.grin}`}>
              <path
                d={`M${mx - w * 1.15} ${my - 6}Q${mx} ${my - 2} ${mx + w * 1.15} ${my - 6}Q${mx + w * 0.9} ${my + w * 1.25} ${mx} ${my + w * 1.25}Q${mx - w * 0.9} ${my + w * 1.25} ${mx - w * 1.15} ${my - 6}Z`}
                className={styles.inside}
              />
              <ellipse
                cx={mx}
                cy={my + w * 0.9}
                rx={w * 0.5}
                ry={w * 0.26}
                className={styles.tongue}
              />
            </g>
            <ellipse
              cx={mx}
              cy={my + w * 0.35}
              rx={w * 0.36}
              ry={w * 0.46}
              className={`${styles.mouth} ${styles.o} ${styles.inside}`}
            />
            {children}
            {/* Hearts, sparkles and thoughts, beside the head. */}
            <g className={styles.fx} transform={`translate(${fx[0]} ${fx[1]})`}>
              <path d={HEART} className={styles.heart} />
              <path d={HEART} className={`${styles.heart} ${styles.second}`} />
              {[
                [0, 0],
                [-70, 90],
                [80, 70],
              ].map(([x, y], n) => (
                <path
                  key={n}
                  d={SPARKLE}
                  transform={`translate(${x} ${y})`}
                  className={styles.sparkle}
                  style={{ "--n": n } as React.CSSProperties}
                />
              ))}
              <text className={styles.thought} y="20">
                ?
              </text>
              <text className={`${styles.thought} ${styles.bang}`} y="20">
                !
              </text>
              {[0, 1, 2].map((n) => (
                <text
                  key={n}
                  className={styles.z}
                  x={n * 40}
                  y={-n * 50}
                  style={{ "--n": n } as React.CSSProperties}
                >
                  z
                </text>
              ))}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/** The color of a slice: darker towards the back. */
function side(back: number) {
  const mix = (a: number, b: number) => Math.round(a + (b - a) * back);
  return `rgb(${mix(214, 120)} ${mix(58, 14)} ${mix(62, 24)})`;
}
