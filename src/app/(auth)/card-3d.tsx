"use client";

import { useRef } from "react";
import styles from "./card-3d.module.css";

/** Centres a raised card in its area and tilts it slightly towards the mouse. */
export function Card3d({ children }: { children: React.ReactNode }) {
  const cardRef = useRef<HTMLDivElement>(null);

  /** x and y run from -1 to 1 across the area. 0, 0 is flat. */
  function tilt(x: number, y: number) {
    cardRef.current?.style.setProperty("--x", x.toFixed(3));
    cardRef.current?.style.setProperty("--y", y.toFixed(3));
  }

  return (
    <main
      className={`${styles.area} relative flex px-4 py-10 sm:px-8`}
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
      <div
        ref={cardRef}
        className={`${styles.card} m-auto w-full max-w-md rounded-2xl bg-surface p-6 sm:p-8`}
      >
        {children}
      </div>
    </main>
  );
}
