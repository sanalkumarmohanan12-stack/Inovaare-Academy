"use client";

import { useRef, ViewTransition } from "react";
import { PRODUCT } from "@/lib/brand";
import { BRAND } from "@/lib/page-transitions";
import { Tagline } from "./tagline";
import { LETTERS, PEAKS, REGISTERED } from "./wall-logo-shapes";
import styles from "./wall-logo.module.css";

/** Slices stacked from the wall to the front. Together they look like thick letters. */
const SLICES = 24;

/**
 * Colored glass, lit from above. The shine ends sharply in the middle, as on a polished pane.
 * Each color runs from the top to the bottom of its line, with how solid it is.
 */
const GLASS = {
  red: { from: 0, to: 1069, colors: ["#ff918b", "#ec5a55", "#dc4141", "#f26a64"] },
  blue: { from: 45, to: 1025, colors: ["#5a90ff", "#1f5ce2", "#043cb5", "#2467ee"] },
  navy: { from: 1480, to: 2580, colors: ["#6681d0", "#2c4697", "#15286e", "#3653ad"] },
};
const STOPS = [
  [0, 0.88],
  [0.47, 0.84],
  [0.48, 0.88],
  [1, 0.72],
];

/** The Inovaare logo and the product name as glass letters on a wall, with the tagline below. Their depth follows the mouse slightly. */
export function WallLogo() {
  const wall = useRef<HTMLDivElement>(null);

  /** x and y run from -1 to 1 across the wall. */
  function look(x: number, y: number) {
    wall.current?.style.setProperty("--x", x.toFixed(3));
    wall.current?.style.setProperty("--y", y.toFixed(3));
  }

  return (
    <div
      ref={wall}
      className={styles.wall}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const area = event.currentTarget.getBoundingClientRect();
        look(
          ((event.clientX - area.left) / area.width) * 2 - 1,
          ((event.clientY - area.top) / area.height) * 2 - 1,
        );
      }}
      onPointerLeave={() => look(0, 0)}
    >
      <svg aria-hidden="true" className={styles.shapes}>
        {Object.entries(GLASS).map(([name, { from, to, colors }]) => (
          <linearGradient
            key={name}
            id={`glass-${name}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={from}
            y2={to}
          >
            {STOPS.map(([offset, opacity], i) => (
              <stop key={i} offset={offset} stopColor={colors[i]} stopOpacity={opacity} />
            ))}
          </linearGradient>
        ))}
        <symbol id="wall-logo" viewBox="0 0 9190 2700">
          <g className={styles.peaks}>
            {PEAKS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <path d={LETTERS} className={styles.letters} />
          <path d={REGISTERED} className={styles.registered} />
          <text x="4400" y="2560" className={styles.name}>
            {PRODUCT}
          </text>
        </symbol>
      </svg>
      <ViewTransition {...BRAND}>
        <div aria-hidden="true" className={styles.logo}>
          <Slice className={styles.far} />
          <Slice className={styles.near} />
          <div className={styles.body}>
            {Array.from({ length: SLICES }, (_, i) => (
              <Slice key={i} className={styles.side} z={i / SLICES} />
            ))}
          </div>
          <Slice className={styles.face} z={1} />
        </div>
      </ViewTransition>
      <Tagline />
    </div>
  );
}

function Slice({ className, z = 0 }: { className: string; z?: number }) {
  return (
    <svg viewBox="0 0 9190 2700" className={className} style={{ "--z": z } as React.CSSProperties}>
      <use href="#wall-logo" />
    </svg>
  );
}
