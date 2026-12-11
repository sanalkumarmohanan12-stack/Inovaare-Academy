"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cueTwins } from "@/components/twins/twins-events";
import type { Twin } from "@/components/twins/twins-feelings";
import { TwinsLogo, type Feelings } from "@/components/twins/twins-logo";
import styles from "./arrival.module.css";

/** The sign-in that the twins last welcomed, in this browser. */
const WELCOMED = "elevate-welcomed";

/** When each part of the arrival happens, in ms from the start. */
const WALKED_IN = 1500;
const SET_DOWN = 1550;
const TO_MIDDLE = 1950;
const MET = 2900;
const SAY_HI = 3100;
const BYE = 5200;
const FLY_HOME = 5400;
const HOME = 6350;

/** Where the top of each twin's head is in its drawing, as a part of the drawing's width and height. */
const HEAD: Record<Twin, [number, number]> = { ally: [0.387, 0.224], apex: [0.613, 0.128] };
/** The drawing's height for its width (the viewBox of twins-logo.tsx). */
const TALL = 1330 / 1864;
/** Which sign each twin brings: Ally brings Compliance from the left, Apex Products from the right. */
const BRINGS: Record<Twin, string> = { ally: "compliance", apex: "product" };

/**
 * The twins open the Library: Ally walks in from the left with the Compliance sign over its head,
 * Apex from the right with the Products sign, and they set them down where they belong, and the
 * books drop in. Then they meet in the middle, wave and say hello, and fly up to the top left
 * corner, where they become the Elevate logo again. Any click or key skips to the end.
 *
 * Only once a sign-in: coming back to the Library later, the twins in the top logo just zoom in and
 * wave. Only on computers, and not when the computer asks for less motion: there the Library just
 * shows, and the logo waves.
 * The page must mark its library with data-arrive and its signs with data-sign (library.module.css
 * keeps the signs and books back until the twins have brought them).
 */
export function LibraryArrival({
  name,
  signedIn,
}: {
  name: string;
  /** When the person signed in (session.ts): a new sign-in gets the whole welcome. */
  signedIn: number;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  // The twins' stage goes on the page's body, so only in the browser.
  const inBrowser = useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );
  const stage = useRef<HTMLDivElement>(null);
  /** Whether the twins bring the signs in this time: decided before the page is painted. */
  const play = useRef(false);
  const twins = useRef<Partial<Record<Twin, HTMLDivElement | null>>>({});
  const feelings = useRef<Partial<Record<Twin, Feelings>>>({});
  const bubble = useRef<HTMLDivElement>(null);

  // Every time the Library shows (also when coming back to it), before the page is painted.
  useLayoutEffect(() => {
    const library = marker.current?.closest<HTMLElement>("[data-arrive]");
    // Waits for the twins' stage, which is only there once in the browser.
    if (!library || !inBrowser) return;
    delete library.dataset.placed;
    delete library.dataset.arrived;
    // The sign-in welcomed last, and when. React may set the page up twice in a row while developing:
    // the second time, moments later, is still the same welcome.
    const [last, at] = (localStorage.getItem(WELCOMED) ?? "").split("|").map(Number);
    const welcomed = last === signedIn && Date.now() - at > 1500;
    if (last !== signedIn) localStorage.setItem(WELCOMED, `${signedIn}|${Date.now()}`);
    play.current =
      !welcomed &&
      matchMedia("(width >= 64rem) and (prefers-reduced-motion: no-preference)").matches;
    if (!play.current) {
      library.dataset.placed = "";
      library.dataset.arrived = "";
      // A refresh of the Library: nothing to greet.
      if (justReloaded()) return;
      // Back in the Library from another page: the twins in the top logo zoom in and wave.
      const hello = window.setTimeout(() => cueTwins("hello"), 450);
      return () => window.clearTimeout(hello);
    }
    // The top logo is away until they fly back to it.
    document.documentElement.dataset.twinsAway = "";
    return () => {
      delete document.documentElement.dataset.twinsAway;
    };
  }, [inBrowser, signedIn]);

  useEffect(() => {
    const library = marker.current?.closest<HTMLElement>("[data-arrive]");
    const ally = twins.current.ally;
    const apex = twins.current.apex;
    const show = stage.current;
    if (!play.current || !library || !ally || !apex || !show) return;
    show.hidden = false;
    const timers: number[] = [];
    const moves: Animation[] = [];
    const clones: HTMLElement[] = [];
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const both = { ally, apex };

    const W = Math.min(220, window.innerWidth * 0.13);
    const H = W * TALL;
    const signs = Object.fromEntries(
      [...library.querySelectorAll<HTMLElement>("[data-sign]")].map((s) => [s.dataset.sign, s]),
    );

    // 1. Each twin walks in from its side, carrying its sign over its head.
    for (const who of ["ally", "apex"] as const) {
      const box = both[who];
      const sign = signs[BRINGS[who]];
      const [hx, hy] = HEAD[who];
      // Without its sign (a customer with only one kind of training), it walks to its side anyway.
      const spot = sign?.getBoundingClientRect() ?? {
        left: window.innerWidth * (who === "ally" ? 0.2 : 0.7),
        top: window.innerHeight * 0.18,
        width: W,
        height: 40,
        bottom: window.innerHeight * 0.18 + 40,
      };
      const x = spot.left + spot.width / 2 - W * hx;
      const y = spot.bottom + 4 - H * hy;
      const from = who === "ally" ? -W - spot.width : window.innerWidth + spot.width;
      if (sign) {
        // A copy of the sign rides over the head, exactly where the real one ends up.
        const copy = sign.cloneNode(true) as HTMLElement;
        const style = getComputedStyle(sign);
        copy.removeAttribute("data-sign");
        copy.className = `${sign.className} ${styles.carried}`;
        copy.style.cssText = `left:${spot.left - x}px;top:${spot.top - y}px;width:${spot.width}px;--accent:${style.getPropertyValue("--accent")};font-family:${style.fontFamily}`;
        box.firstElementChild!.append(copy);
        clones.push(copy);
      }
      box.style.width = `${W}px`;
      box.firstElementChild!.classList.add(styles.walk);
      moves.push(
        box.animate(
          [
            { transform: `translate(${from}px, ${y}px)` },
            { transform: `translate(${x}px, ${y}px)` },
          ],
          { duration: WALKED_IN, easing: "cubic-bezier(0.25, 0.6, 0.35, 1)", fill: "forwards" },
        ),
      );
      feelings.current[who]?.feel("both", "carry", SET_DOWN);
    }

    // 2. They set the signs down where they belong, with a little bow, and the books drop in.
    at(SET_DOWN, () => {
      for (const box of [ally, apex]) {
        box.firstElementChild!.classList.remove(styles.walk);
        moves.push(
          box.firstElementChild!.animate(
            [{ translate: "0 0" }, { translate: "0 6%" }, { translate: "0 0" }],
            { duration: 350, easing: "ease-in-out" },
          ),
        );
      }
      clones.forEach((copy) => copy.remove());
      library.dataset.placed = "";
      for (const who of ["ally", "apex"] as const)
        feelings.current[who]?.feel("both", "happy", 500);
    });

    // 3. They walk to the middle and meet, as the logo, a little bigger.
    const grow = 1.35;
    const meetX = window.innerWidth / 2 - (W * grow) / 2;
    const meetY = window.innerHeight * 0.42 - (H * grow) / 2;
    at(TO_MIDDLE, () => {
      for (const box of [ally, apex]) {
        box.firstElementChild!.classList.add(styles.walk);
        const now = getComputedStyle(box).transform;
        moves.push(
          box.animate(
            [{ transform: now }, { transform: `translate(${meetX}px, ${meetY}px) scale(${grow})` }],
            { duration: MET - TO_MIDDLE, easing: "ease-in-out", fill: "forwards" },
          ),
        );
      }
    });

    // 4. They wave and say hello.
    at(MET, () => {
      for (const box of [ally, apex]) box.firstElementChild!.classList.remove(styles.walk);
      feelings.current.ally?.cue("hello");
      feelings.current.apex?.cue("hello");
    });
    at(SAY_HI, () => {
      const say = bubble.current;
      if (!say) return;
      say.style.left = `${meetX + W * grow * 0.86}px`;
      say.style.top = `${meetY - 8}px`;
      say.hidden = false;
    });
    at(BYE, () => {
      if (bubble.current) bubble.current.hidden = true;
    });

    // 5. They fly up to the top left corner and become the logo beside Elevate again.
    at(FLY_HOME, () => {
      const logo = document.querySelector("[data-elevate-logo] svg")?.getBoundingClientRect();
      if (!logo) return;
      const scale = logo.width / W;
      const midX = (meetX + logo.left) / 2;
      const midY = Math.min(meetY, logo.top) - window.innerHeight * 0.08;
      for (const box of [ally, apex]) {
        moves.push(
          box.animate(
            [
              { transform: `translate(${meetX}px, ${meetY}px) scale(${grow})` },
              { transform: `translate(${midX}px, ${midY}px) scale(${(grow + scale) / 2})` },
              { transform: `translate(${logo.left}px, ${logo.top}px) scale(${scale})` },
            ],
            { duration: HOME - FLY_HOME, easing: "ease-in-out", fill: "forwards" },
          ),
        );
      }
      for (const who of ["ally", "apex"] as const)
        feelings.current[who]?.feel("both", "happy", 900);
    });

    function finish() {
      timers.forEach((t) => window.clearTimeout(t));
      moves.forEach((m) => m.cancel());
      clones.forEach((copy) => copy.remove());
      if (library && library.dataset.placed === undefined) {
        library.dataset.placed = "";
        library.dataset.arrived = "";
      }
      delete document.documentElement.dataset.twinsAway;
      if (show) show.hidden = true;
      if (bubble.current) bubble.current.hidden = true;
      for (const box of [ally, apex]) box?.firstElementChild?.classList.remove(styles.walk);
    }
    at(HOME, () => {
      finish();
      // Home again: the logo giggles.
      window.setTimeout(() => cueTwins("right"), 60);
    });
    // Any click or key skips to the end.
    const skip = () => finish();
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      finish();
    };
  }, [inBrowser]);

  return (
    <>
      <span ref={marker} hidden />
      {inBrowser &&
        createPortal(
          <div ref={stage} className={styles.stage} aria-hidden="true" hidden>
            {(["ally", "apex"] as const).map((who) => (
              <div
                key={who}
                ref={(box) => {
                  twins.current[who] = box;
                }}
                className={styles.twin}
                data-solo={who}
              >
                <div className={styles.body}>
                  <TwinsLogo
                    still
                    onFeelings={(f) => {
                      feelings.current[who] = f;
                    }}
                  />
                </div>
              </div>
            ))}
            <div ref={bubble} className={styles.bubble} hidden>
              Hi {name}! Your Library is ready.
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Nothing to subscribe to: being in the browser doesn't change. */
function noChanges() {
  return () => {};
}

/** Whether the page has just been refreshed, rather than the Library opened from another page. */
function justReloaded() {
  const [load] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  // The refresh is the page's own load: coming back to the Library later is a visit again.
  return load?.type === "reload" && performance.now() < 5000;
}
