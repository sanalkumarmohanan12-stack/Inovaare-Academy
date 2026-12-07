"use client";

import dynamic from "next/dynamic";
import styles from "./ascent.module.css";

/** Remotion's player reads the clock as it starts, so it only runs in the browser. Until then its place is kept. */
export const Ascent = dynamic(() => import("./ascent/player"), {
  ssr: false,
  loading: () => (
    <div aria-hidden="true" className={styles.scene} style={{ aspectRatio: "16 / 9" }} />
  ),
});
