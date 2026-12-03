"use client";

import { useState } from "react";
import { PRODUCT, PRODUCT_NAME } from "@/lib/brand";
import styles from "./brand-panel.module.css";
import { Logo3d } from "./logo-3d";

/** Icons are drawn on a 24 × 24 grid. */
const steps = [
  {
    label: "Courses",
    icon: "M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Zm0 0v13",
  },
  {
    label: "Live lessons",
    icon: "M3.5 5h17v11.5h-17ZM10.25 8.25v5l4-2.5ZM8.5 20h7",
  },
  {
    label: "Questions",
    icon: "M4 4.5h16V16h-8.5L7 20v-4H4ZM8 8.75h8M8 12h5",
  },
  {
    label: "Progress",
    icon: "M4 20h16M6.5 16.5v-3M12 16.5v-7M17.5 16.5v-12",
  },
  {
    label: "Certificate",
    icon: "M12 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8.5 13.5l-1.5 7 5-2.5 5 2.5-1.5-7M9.75 9l1.6 1.6 2.9-3",
  },
];

/**
 * The dark blue half of the sign-in page: the product name with the parts of learning revolving
 * around it. Phones show only the blue background, because the card covers it.
 */
export function BrandPanel() {
  const [paused, setPaused] = useState(false);
  return (
    <aside
      aria-label={PRODUCT_NAME}
      data-paused={paused}
      className={`${styles.panel} absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-stage text-white lg:sticky lg:bottom-auto lg:h-dvh`}
    >
      <div className={`${styles.stage} hidden lg:block`}>
        <svg aria-hidden="true" viewBox="-50 -50 100 100" className={styles.rings}>
          <circle r="37" className={styles.track} />
          <circle r="45.5" className={styles.dots} />
        </svg>

        <div className={styles.name}>
          <Logo3d className={styles.logo} />
          <p>
            <span className="sr-only">{PRODUCT_NAME}</span>
            <span aria-hidden="true" className={styles.word}>
              {[...PRODUCT].map((letter, i) => (
                <span key={i} style={{ "--i": i } as React.CSSProperties}>
                  {letter}
                </span>
              ))}
            </span>
          </p>
        </div>

        <ul aria-hidden="true">
          {steps.map(({ label, icon }, i) => (
            <li
              key={label}
              className={styles.step}
              style={{ "--i": i, "--count": steps.length } as React.CSSProperties}
            >
              <span className={styles.badge}>
                <svg viewBox="0 0 24 24">
                  <path d={icon} />
                </svg>
              </span>
              <span className={styles.label}>{label}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => setPaused(!paused)}
        className={`${styles.pause} absolute right-5 bottom-5 hidden min-h-11 cursor-pointer rounded-lg px-3 text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-white lg:block`}
      >
        {paused ? "Play animation" : "Pause animation"}
      </button>
    </aside>
  );
}
