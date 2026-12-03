"use client";

import styles from "./logo-3d.module.css";
import { useSpin } from "./use-spin";

/** The Inovaare peaks, traced from the official artwork. */
const PEAKS =
  "M0 723 434 87 548 253 721 0l434 634h-111L723 189 614 348l254 373H742L549 440 415 636H287L485 346 436 276 128 723Z";

/** Slices stacked from back to front. Together they look like one solid piece. */
const SLICES = 24;

/** The Inovaare mark as a solid 3D object. It sways by itself, and people can drag or click to spin it. */
export function Logo3d({ className }: { className?: string }) {
  const { targetRef, handlers } = useSpin<HTMLDivElement>();
  return (
    <div className={`${styles.logo} ${className ?? ""}`}>
      <div aria-hidden="true" className={styles.scene}>
        <div className={styles.shadow} />
        <div ref={targetRef} className={styles.spin}>
          <div className={styles.solid}>
            {Array.from({ length: SLICES }, (_, i) => (
              <svg
                key={i}
                viewBox="0 0 1155 723"
                className={i === 0 || i === SLICES - 1 ? styles.face : styles.side}
                style={{ "--z": i / (SLICES - 1) - 0.5 } as React.CSSProperties}
              >
                <path d={PEAKS} />
              </svg>
            ))}
          </div>
        </div>
      </div>
      <button
        type="button"
        aria-label="Spin the Inovaare logo"
        title="Drag or click to spin"
        className={styles.control}
        {...handlers}
      />
    </div>
  );
}
