"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { TwinsLogo, type Feelings } from "@/components/twins/twins-logo";
import styles from "./coming-soon.module.css";

/** The drawing's height for its width (the viewBox of twins-logo.tsx). */
const TALL = 1330 / 1864;
/** Where the top of each twin's head is in the drawing, as a part of its width and height. */
const ALLY_HEAD = [0.387, 0.224];
const APEX_HEAD = [0.613, 0.128];

/** When each part happens, in ms. */
const OUT = 650;
const HOLD = 2600;
const BACK = 550;

/**
 * A book whose training isn't published yet doesn't open. Instead Ally and Apex pop out of it, holding a "Coming
 * soon" hoarding over their heads in the middle of the screen, stay a moment, and hop back into the book. Any click or key sends them back early. Books of
 * this kind are `li[data-ready="false"]` in the Library (page.tsx).
 */
export function ComingSoon({ font }: { font: string }) {
  const inBrowser = useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );
  const box = useRef<HTMLDivElement>(null);
  const feelings = useRef<Feelings | null>(null);
  const [training, setTraining] = useState("");

  useEffect(() => {
    if (!inBrowser) return;
    let timers: number[] = [];
    let move: Animation | null = null;
    let from = "";
    let showing = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function back() {
      const twins = box.current;
      if (!showing || !twins) return;
      showing = false;
      timers.forEach((t) => window.clearTimeout(t));
      timers = [];
      const now = getComputedStyle(twins).transform;
      move?.cancel();
      move = twins.animate(
        still
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: now, opacity: 1 },
              { transform: from, opacity: 0 },
            ],
        { duration: BACK, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" },
      );
      move.onfinish = () => {
        twins.hidden = true;
      };
    }

    function out(book: HTMLElement) {
      const twins = box.current;
      if (!twins) return;
      timers.forEach((t) => window.clearTimeout(t));
      timers = [];
      move?.cancel();
      setTraining(book.querySelector("h3")?.textContent?.trim() ?? "");
      const cover = (book.firstElementChild as HTMLElement | null) ?? book;
      const at = cover.getBoundingClientRect();
      // Out of the book to the middle of the screen, big, with the hoarding high over their heads.
      const W = Math.min(440, window.innerWidth * 0.3);
      const H = W * TALL;
      const x = (window.innerWidth - W) / 2;
      const y = Math.max(window.innerHeight * 0.58 - H / 2, W * 0.5);
      twins.style.width = `${W}px`;
      twins.style.setProperty("--w", `${W}px`);
      twins.hidden = false;
      showing = true;
      // From the middle of the book, tiny.
      const s = 0.12;
      from = `translate(${at.left + at.width / 2 - (W * s) / 2}px, ${at.top + at.height * 0.4 - (H * s) / 2}px) scale(${s})`;
      const to = `translate(${x}px, ${y}px) scale(1)`;
      move = twins.animate(
        still
          ? [
              { transform: to, opacity: 0 },
              { transform: to, opacity: 1 },
            ]
          : [
              { transform: from, opacity: 0 },
              { transform: from, opacity: 1, offset: 0.15 },
              { transform: `translate(${x}px, ${y - 40}px) scale(1.06)`, offset: 0.7 },
              { transform: to, opacity: 1 },
            ],
        { duration: OUT, easing: "cubic-bezier(0.3, 1.2, 0.5, 1)", fill: "forwards" },
      );
      feelings.current?.feel("both", "carry", OUT + HOLD);
      timers.push(window.setTimeout(back, OUT + HOLD));
    }

    function onClick(event: MouseEvent) {
      const book = (event.target as Element | null)?.closest<HTMLElement>('li[data-ready="false"]');
      if (book) {
        // Nothing to open yet: the twins say so instead.
        event.preventDefault();
        out(book);
      } else back();
    }
    const onKey = (event: KeyboardEvent) => event.key !== "Enter" && back();
    // In the capture phase, before the link would open the training.
    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", back, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", back);
      timers.forEach((t) => window.clearTimeout(t));
      move?.cancel();
    };
  }, [inBrowser]);

  if (!inBrowser) return null;
  return createPortal(
    <div className={styles.stage} aria-live="polite">
      <div ref={box} className={styles.twins} hidden>
        {/* The hoarding, on two posts that the twins hold up: one over each head. */}
        <span
          aria-hidden="true"
          className={styles.post}
          style={{ left: `${ALLY_HEAD[0] * 100}%`, "--to": ALLY_HEAD[1] } as React.CSSProperties}
        />
        <span
          aria-hidden="true"
          className={styles.post}
          style={{ left: `${APEX_HEAD[0] * 100}%`, "--to": APEX_HEAD[1] } as React.CSSProperties}
        />
        <div className={`${font} ${styles.hoarding}`} role="status">
          <span className={styles.soon}>Coming soon</span>
          {training && <span className={styles.what}>{training}</span>}
        </div>
        <TwinsLogo
          still
          onFeelings={(f) => {
            feelings.current = f;
          }}
        />
      </div>
    </div>,
    document.body,
  );
}

/** Nothing to subscribe to: being in the browser doesn't change. */
function noChanges() {
  return () => {};
}
