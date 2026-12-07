"use client";

import { useState } from "react";
import { TAGLINE } from "@/lib/brand";
import { Ascent } from "./ascent";
import styles from "./tagline.module.css";

/** The words arrive one by one. Then each in turn grows strong, again and again, above a learner climbing a stair of books. */
export function Tagline() {
  const [paused, setPaused] = useState(false);
  return (
    <div className={styles.area} data-paused={paused}>
      <div className={styles.row}>
        <p className={styles.tagline}>
          {TAGLINE.map((word, i) => (
            <span key={word} className={styles.line} style={{ "--i": i } as React.CSSProperties}>
              <span className={styles.word}>{word}</span>{" "}
            </span>
          ))}
        </p>
        <button
          type="button"
          aria-label={paused ? "Play the animation" : "Pause the animation"}
          onClick={() => setPaused(!paused)}
          className={styles.pause}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
            <path d={paused ? "M6 3.5v13l10.5-6.5Z" : "M5 4h3.5v12H5ZM11.5 4H15v12h-3.5Z"} />
          </svg>
        </button>
      </div>
      <Ascent paused={paused} />
    </div>
  );
}
