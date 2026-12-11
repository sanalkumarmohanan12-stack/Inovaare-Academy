"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cueTwins, TOPICS_ROLLED_EVENT } from "./twins/twins-events";
import { TwinsLogo, type Feelings } from "./twins/twins-logo";
import styles from "./topics-roll.module.css";

/** How long the page takes to open (the view transitions in globals.css), before the twins start. */
const OPENING = 700;
const LANDED = 650;
const ROLL = 1400;
const CHEER = 450;
const FLY_BACK = 750;
/** The drawing's height for its width, and where the twins' feet are in it. */
const TALL = 1330 / 1864;
const FEET = 0.93;
/**
 * Coming into a training in the Learning Studio: the twins hop off the logo at the top, land at the
 * top of the list of topics, and roll it down like a blind, riding its roller, so the topics appear
 * behind them. At the bottom they cheer, and fly back to the logo. Any click or key skips it. It
 * plays each time the training is opened, not when moving between its topics.
 *
 * The list starts rolled up (its data-rolled, topics.module.css). Only on computers, and not when the
 * computer asks for less motion: there the topics just show.
 */
export function TopicsRoll({ list }: { list: RefObject<HTMLElement | null> }) {
  // The twins' stage goes on the page's body, so only in the browser.
  const inBrowser = useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );
  const stage = useRef<HTMLDivElement>(null);
  const twins = useRef<HTMLDivElement>(null);
  const roller = useRef<HTMLDivElement>(null);
  const feelings = useRef<Feelings>(null);
  /** Whether the twins roll the topics down this time: decided before the page is painted. */
  const play = useRef(false);

  // Each time the training opens (also when coming back to it), before the page is painted.
  useLayoutEffect(() => {
    const nav = list.current;
    if (!nav || !inBrowser) return;
    play.current =
      nav.offsetParent !== null &&
      matchMedia("(width >= 64rem) and (prefers-reduced-motion: no-preference)").matches;
    if (play.current) nav.setAttribute("data-rolled", "");
    else nav.removeAttribute("data-rolled");
  }, [inBrowser, list]);

  useEffect(() => {
    const root = document.documentElement;
    const nav = list.current;
    const show = stage.current;
    const pair = twins.current;
    const bar = roller.current;
    if (!inBrowser || !play.current || !nav || !show || !pair || !bar) return;

    const timers: number[] = [];
    const moves: Animation[] = [];
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const place = (x: number, y: number, scale = 1) => `translate(${x}px, ${y}px) scale(${scale})`;

    at(OPENING, () => {
      const logo = document.querySelector("[data-elevate-logo] svg")?.getBoundingClientRect();
      const box = nav.getBoundingClientRect();
      const W = Math.min(box.width * 0.42, 160);
      const H = W * TALL;
      const x = box.left + box.width / 2 - W / 2;
      const top = box.top - H * FEET;
      const bottom = box.bottom - H * FEET;
      pair.style.width = `${W}px`;
      bar.style.width = `${box.width - 20}px`;
      bar.style.left = `${box.left + 10}px`;
      root.dataset.twinsAway = "";
      show.hidden = false;

      // 1. They hop off the logo and land on the roller at the top of the topics.
      const from = logo ? place(logo.left, logo.top, logo.width / W) : place(x, -H);
      const over = place((x + (logo?.left ?? x)) / 2, Math.min(top, logo?.top ?? 0) - 40, 0.8);
      moves.push(
        pair.animate([{ transform: from }, { transform: over }, { transform: place(x, top) }], {
          duration: LANDED,
          easing: "ease-in-out",
          fill: "forwards",
        }),
        bar.animate(
          [
            { transform: `translateY(${box.top}px) scaleX(0)`, opacity: 0 },
            { transform: `translateY(${box.top}px) scaleX(1)`, opacity: 1 },
          ],
          { duration: 300, delay: LANDED - 250, easing: "ease-out", fill: "forwards" },
        ),
      );
      feelings.current?.feel("both", "surprised", LANDED);

      // 2. They roll the topics down.
      at(LANDED, () => {
        nav.removeAttribute("data-rolled");
        const easing = "cubic-bezier(0.45, 0, 0.4, 1)";
        pair.firstElementChild?.classList.add(styles.walk);
        moves.push(
          nav.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], {
            duration: ROLL,
            easing,
          }),
          pair.animate([{ transform: place(x, top) }, { transform: place(x, bottom) }], {
            duration: ROLL,
            easing,
            fill: "forwards",
          }),
          bar.animate(
            [
              { transform: `translateY(${box.top}px)`, opacity: 1 },
              { transform: `translateY(${box.bottom - 16}px)`, opacity: 1 },
            ],
            { duration: ROLL, easing, fill: "forwards" },
          ),
        );
        feelings.current?.feel("both", "happy", ROLL);
      });

      // 3. All rolled down: the roller is used up, and they cheer.
      at(LANDED + ROLL, () => {
        pair.firstElementChild?.classList.remove(styles.walk);
        moves.push(
          bar.animate(
            [
              { transform: `translateY(${box.bottom - 16}px)`, opacity: 1 },
              { transform: `translateY(${box.bottom - 16}px) scaleX(0)`, opacity: 0 },
            ],
            { duration: 250, easing: "ease-in", fill: "forwards" },
          ),
        );
        feelings.current?.feel("both", "celebrate", CHEER + 300);
      });

      // 4. They fly back to the logo.
      at(LANDED + ROLL + CHEER, () => {
        const home = document.querySelector("[data-elevate-logo] svg")?.getBoundingClientRect();
        if (!home) return;
        moves.push(
          pair.animate(
            [
              { transform: place(x, bottom) },
              { transform: place((x + home.left) / 2, (bottom + home.top) / 2, 0.7) },
              { transform: place(home.left, home.top, home.width / W) },
            ],
            { duration: FLY_BACK, easing: "ease-in-out", fill: "forwards" },
          ),
        );
      });
      at(LANDED + ROLL + CHEER + FLY_BACK, () => {
        finish();
        // Home again: the logo giggles.
        window.setTimeout(() => cueTwins("right"), 60);
        window.dispatchEvent(new Event(TOPICS_ROLLED_EVENT));
      });
    });

    function finish() {
      timers.forEach((t) => window.clearTimeout(t));
      moves.forEach((m) => m.cancel());
      pair?.firstElementChild?.classList.remove(styles.walk);
      nav?.removeAttribute("data-rolled");
      delete root.dataset.twinsAway;
      if (show) show.hidden = true;
    }
    // Any click or key skips it.
    window.addEventListener("pointerdown", finish);
    window.addEventListener("keydown", finish);
    return () => {
      window.removeEventListener("pointerdown", finish);
      window.removeEventListener("keydown", finish);
      finish();
    };
  }, [inBrowser, list]);

  if (!inBrowser) return null;
  return createPortal(
    <div ref={stage} className={styles.stage} aria-hidden="true" hidden>
      <div ref={roller} className={styles.roller} />
      <div ref={twins} className={styles.twins}>
        <div>
          <TwinsLogo
            still
            onFeelings={(f) => {
              feelings.current = f;
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Nothing to subscribe to: being in the browser doesn't change. */
function noChanges() {
  return () => {};
}
