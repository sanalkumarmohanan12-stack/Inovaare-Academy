"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cueTwins, TOPICS_ROLLED_EVENT } from "./twins/twins-events";
import { TwinsLogo, type Feelings } from "./twins/twins-logo";
import styles from "./certificate-cheer.module.css";

/** When each part happens, in ms from when the twins are back in the logo after rolling the topics. */
/** After the logo's giggle at the end of the roll has begun, which would take over Apex's pose. */
const SET_OFF = 650;
const DOWN = 1100;
const SAY = 250;
const HOLD = 3400;
const BACK = 900;
/** The drawing's height for its width (the viewBox of twins-logo.tsx). */
const TALL = 1330 / 1864;
/** The middle of Apex's body in the drawing, as a part of its width. */
const APEX_MIDDLE = 0.66;
const CONFETTI = ["#4cd7f6", "#ffd23f", "#e3262e", "#7cf29a", "#ffffff", "#3e70e8"];

/**
 * Coming into a training whose certificate the person has: once the twins have rolled the topics
 * down and are back in the logo, Apex comes down from it holding the certificate up, grows big in
 * the middle of the page, and says "Congratulations! You are Elevate HIPAA certified." Then it flies
 * back to the logo. Any click or key skips it. It plays each time the training is opened, like the
 * rolling of the topics, and not where that doesn't play (phones, less motion).
 */
export function CertificateCheer({ training }: { training: string }) {
  // The stage goes on the page's body, so only in the browser.
  const inBrowser = useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );
  const stage = useRef<HTMLDivElement>(null);
  const apex = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const confetti = useRef<HTMLDivElement>(null);
  const feelings = useRef<Feelings>(null);

  useEffect(() => {
    const root = document.documentElement;
    const show = stage.current;
    const box = apex.current;
    const say = bubble.current;
    const party = confetti.current;
    if (!inBrowser || !show || !box || !say || !party) return;

    const timers: number[] = [];
    const moves: Animation[] = [];
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const place = (x: number, y: number, scale = 1) => `translate(${x}px, ${y}px) scale(${scale})`;

    function play() {
      finish();
      at(SET_OFF, () => {
        const logo = document.querySelector("[data-elevate-logo] svg")?.getBoundingClientRect();
        if (!logo) return;
        const W = Math.min(440, window.innerWidth * 0.3, window.innerHeight * 0.75);
        const H = W * TALL;
        const x = window.innerWidth / 2 - W * APEX_MIDDLE;
        const y = window.innerHeight * 0.42 - H / 2;
        const home = place(logo.left, logo.top, logo.width / W);
        box!.style.width = `${W}px`;
        root.dataset.apexAway = "";
        show!.hidden = false;

        // 1. Apex drops out of the logo with the certificate held up, and grows big in the middle.
        moves.push(
          box!.animate(
            [
              { transform: home },
              {
                transform: place(logo.left + 40, logo.top + 30, (logo.width / W) * 1.6),
                offset: 0.2,
              },
              { transform: place(x, y + 24, 1.04), offset: 0.85 },
              { transform: place(x, y) },
            ],
            { duration: DOWN, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)", fill: "forwards" },
          ),
        );
        feelings.current?.feel("apex", "carry", DOWN + SAY + HOLD);

        // 2. In the middle: confetti, and it says so.
        at(DOWN, () => {
          moves.push(
            box!.firstElementChild!.animate(
              [{ translate: "0 0" }, { translate: "0 -5%" }, { translate: "0 0" }],
              { duration: 420, easing: "ease-out" },
            ),
          );
          burst(party!, window.innerWidth / 2, y + H * 0.25, moves);
        });
        at(DOWN + SAY, () => {
          say!.style.left = `${window.innerWidth / 2}px`;
          say!.style.top = `${y + H * 0.98}px`;
          say!.hidden = false;
        });

        // 3. It flies back up into the logo.
        at(DOWN + SAY + HOLD, () => {
          say!.hidden = true;
          const now = document.querySelector("[data-elevate-logo] svg")?.getBoundingClientRect();
          const back = now ? place(now.left, now.top, now.width / W) : home;
          moves.push(
            box!.animate(
              [
                { transform: place(x, y) },
                { transform: place(x * 0.6, y * 0.4, 0.55), offset: 0.5 },
                { transform: back },
              ],
              { duration: BACK, easing: "ease-in-out", fill: "forwards" },
            ),
          );
          feelings.current?.feel("apex", "happy", BACK);
        });
        at(DOWN + SAY + HOLD + BACK, () => {
          finish();
          window.setTimeout(() => cueTwins("right"), 60);
        });
      });
    }

    function finish() {
      timers.forEach((t) => window.clearTimeout(t));
      timers.length = 0;
      moves.forEach((m) => m.cancel());
      moves.length = 0;
      party?.replaceChildren();
      delete root.dataset.apexAway;
      if (say) say.hidden = true;
      if (show) show.hidden = true;
    }

    window.addEventListener(TOPICS_ROLLED_EVENT, play);
    // Any click or key skips it.
    window.addEventListener("pointerdown", finish);
    window.addEventListener("keydown", finish);
    return () => {
      window.removeEventListener(TOPICS_ROLLED_EVENT, play);
      window.removeEventListener("pointerdown", finish);
      window.removeEventListener("keydown", finish);
      finish();
    };
  }, [inBrowser]);

  if (!inBrowser) return null;
  return createPortal(
    <div ref={stage} className={styles.stage} aria-hidden="true" hidden>
      <div ref={confetti} />
      <div ref={apex} className={styles.apex}>
        <div className={styles.body}>
          <TwinsLogo
            still
            onFeelings={(f) => {
              feelings.current = f;
            }}
          />
          <Certificate />
        </div>
      </div>
      <div ref={bubble} className={styles.bubble} hidden>
        Congratulations! You are <strong>Elevate {training}</strong> certified.
      </div>
    </div>,
    document.body,
  );
}

/** The certificate Apex holds up: a white sheet with a blue border, lines of writing and a gold seal. */
function Certificate() {
  return (
    <svg viewBox="0 0 140 100" className={styles.certificate}>
      <rect
        x="2"
        y="2"
        width="136"
        height="96"
        rx="6"
        fill="#fff"
        stroke="#1f56d6"
        strokeWidth="4"
      />
      <rect
        x="10"
        y="10"
        width="120"
        height="80"
        rx="3"
        fill="none"
        stroke="#9dbaf2"
        strokeWidth="1.5"
      />
      <text
        x="70"
        y="31"
        textAnchor="middle"
        fill="#0b1f5c"
        fontSize="14"
        fontWeight="800"
        letterSpacing="1.5"
      >
        CERTIFIED
      </text>
      <path
        d="M30 46h80M38 56h64M46 66h30"
        stroke="#b9c8ea"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M98 70l-6 22 9-5 5 8 4-23zM108 70l6 22-9-5-5 8-4-23z" fill="#e3262e" />
      <circle cx="103" cy="68" r="12" fill="#ffc83d" stroke="#e09b12" strokeWidth="2.5" />
      <path
        d="M97.5 68l4 4 7-8"
        fill="none"
        stroke="#9a6200"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A burst of confetti from a point, falling away. */
function burst(into: HTMLElement, x: number, y: number, moves: Animation[]) {
  for (let i = 0; i < 36; i++) {
    const bit = document.createElement("i");
    bit.className = styles.bit;
    bit.style.background = CONFETTI[i % CONFETTI.length];
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    into.append(bit);
    const angle = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
    const far = 140 + Math.random() * 220;
    const dx = Math.cos(angle) * far;
    const dy = Math.sin(angle) * far * 0.7;
    const spin = Math.random() * 720 - 360;
    moves.push(
      bit.animate(
        [
          { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(${dx}px, ${dy}px) rotate(${spin / 2}deg)`,
            opacity: 1,
            offset: 0.4,
          },
          { transform: `translate(${dx * 1.2}px, ${dy + 260}px) rotate(${spin}deg)`, opacity: 0 },
        ],
        {
          duration: 1800 + Math.random() * 700,
          easing: "cubic-bezier(0.2, 0.7, 0.4, 1)",
          fill: "forwards",
        },
      ),
    );
  }
}

/** Nothing to subscribe to: being in the browser doesn't change. */
function noChanges() {
  return () => {};
}
