import Image from "next/image";
import { Suspense, ViewTransition } from "react";
import { TwinsLogo } from "@/components/twins/twins-logo";
import { AUTH_PAGE } from "@/lib/page-transitions";
import styles from "./auth.module.css";
import { AuthTabs } from "./auth-tabs";
import { BrandPanel } from "./brand-panel";

/**
 * Night blue, as in the leadership story: the twins and the name on the left, over two see-through
 * mountains with a path of light up them, and a card of light frosted glass on the right, with the
 * Inovaare logo on top. Phones only have the card, with the twins above the logo.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition {...AUTH_PAGE}>
      <div className="night relative isolate grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
        <Backdrop />
        <BrandPanel />
        <main className="relative flex px-4 py-10 sm:px-8 lg:pr-[8vw]">
          <div className={`${styles.card} m-auto w-full max-w-md rounded-3xl p-7 sm:p-9`}>
            <div className="mx-auto mb-3 w-28 lg:hidden">
              <TwinsLogo />
            </div>
            <Image
              src="/inovaare.svg"
              alt="Inovaare"
              width={216}
              height={25}
              unoptimized
              loading="eager"
              className="mx-auto h-auto w-44 sm:w-54"
            />
            {/* The tabs read the address, which an invitation link only has when it is opened. */}
            <Suspense>
              <AuthTabs />
            </Suspense>
            {children}
          </div>
        </main>
      </div>
    </ViewTransition>
  );
}

/**
 * The mountains, in logo units of a 1600 by 900 screen: two peaks, and the path of light along their
 * ridges, up the first, down into the dip where they cross, and up the second; with its stops.
 */
const PEAKS = [
  [300, 900, 830, 520, 1360, 900],
  [720, 900, 1260, 330, 1800, 900],
];
/** Where the first peak's right side crosses the second peak's left side. */
const DIP = [979, 627];
const PATH = [[300, 900], [830, 520], DIP, [1260, 330]];
const STOPS = [
  [539, 729],
  [698, 615],
  [830, 520],
  [1260, 330],
];

function Backdrop() {
  return (
    <div aria-hidden="true" className={styles.backdrop}>
      <span className={styles.light} />
      <span className={styles.light} />
      <span className={styles.light} />
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className={styles.range}>
        {PEAKS.map(([ax, ay, tx, ty, bx, by], i) => (
          <path key={i} d={`M${ax} ${ay} ${tx} ${ty} ${bx} ${by}Z`} className={styles.peak} />
        ))}
        <polyline
          points={PATH.map((p) => p.join(" ")).join(" ")}
          pathLength={1}
          className={styles.path}
        />
        {STOPS.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="5"
            className={styles.stop}
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </svg>
    </div>
  );
}
