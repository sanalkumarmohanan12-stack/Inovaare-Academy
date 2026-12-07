"use client";

import { useRef } from "react";
import styles from "./auth.module.css";

/**
 * Centres the card in its area and tilts it towards the mouse, like a pane of glass held in the
 * hand. A glare follows the mouse across it. It lies flat while people type.
 */
export function TiltCard({ children }: { children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);

  /** x and y run from -1 to 1 across the area. 0, 0 is the resting tilt. */
  function tilt(x: number, y: number) {
    card.current?.style.setProperty("--x", x.toFixed(3));
    card.current?.style.setProperty("--y", y.toFixed(3));
  }

  return (
    <main
      className={`${styles.stage} relative flex px-4 py-10 sm:px-8 lg:pr-[8vw]`}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const area = event.currentTarget.getBoundingClientRect();
        tilt(
          ((event.clientX - area.left) / area.width) * 2 - 1,
          ((event.clientY - area.top) / area.height) * 2 - 1,
        );
      }}
      onPointerLeave={() => tilt(0, 0)}
    >
      <div ref={card} className={`${styles.card} m-auto w-full max-w-md rounded-3xl p-7 sm:p-9`}>
        <span aria-hidden="true" className={styles.glare} />
        {children}
      </div>
    </main>
  );
}
