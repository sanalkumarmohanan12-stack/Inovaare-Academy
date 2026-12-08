import { Suspense, ViewTransition } from "react";
import { PEAKS, PEAKS_VIEWBOX } from "@/lib/brand";
import { AUTH_PAGE } from "@/lib/page-transitions";
import styles from "./auth.module.css";
import { AuthTabs } from "./auth-tabs";
import { BrandPanel } from "./brand-panel";
import { TiltCard } from "./tilt-card";

/** Outlines of the peaks that rise slowly up the page: left in %, width in rem, seconds to rise, start. */
const RISING = [
  [6, 5, 26, -4],
  [22, 3, 20, -14],
  [38, 7, 34, -22],
  [51, 4, 24, -8],
  [64, 6, 30, -18],
  [79, 3.5, 22, -2],
  [91, 5.5, 28, -12],
];

/**
 * Light glass: the name on the left, and a frosted card on the right, which tilts like glass over
 * the dark blue, where panes of frosted glass float. Phones only have the card.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition {...AUTH_PAGE}>
      <div className="relative isolate grid min-h-dvh lg:grid-cols-[1.12fr_1fr]">
        <div aria-hidden="true" className={styles.backdrop}>
          <span className={styles.light} />
          <span className={styles.light} />
          <span className={styles.light} />
          <span className={styles.light} />
          <span className={styles.streaks} />
          <span className={`${styles.pane} ${styles.round}`} />
          <span className={`${styles.pane} ${styles.big}`} />
          <span className={`${styles.pane} ${styles.tall}`} />
          {RISING.map(([left, size, time, delay]) => (
            <svg
              key={left}
              viewBox={PEAKS_VIEWBOX}
              className={styles.rise}
              data-dark={left > 55 ? "" : undefined}
              style={
                {
                  left: `${left}%`,
                  width: `${size}rem`,
                  animationDuration: `${time}s`,
                  animationDelay: `${delay}s`,
                } as React.CSSProperties
              }
            >
              <path d={PEAKS} />
            </svg>
          ))}
        </div>
        <BrandPanel />
        <TiltCard>
          <svg
            role="img"
            aria-label="Inovaare"
            viewBox={PEAKS_VIEWBOX}
            className="mx-auto block h-11 w-auto"
          >
            <path d={PEAKS} pathLength={1} className={styles.draw} />
          </svg>
          {/* The tabs read the address, which an invitation link only has when it is opened. */}
          <Suspense>
            <AuthTabs />
          </Suspense>
          {children}
        </TiltCard>
      </div>
    </ViewTransition>
  );
}
