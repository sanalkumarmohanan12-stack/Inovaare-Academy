import { TWINS_EVENT, type TwinsMood } from "./twins-events";

/**
 * What a twin can feel. There is no anger: a mistake gets kind sympathy ("oops"), never a frown.
 * Each one is drawn by twins.module.css, from the twin's data-feel.
 */
export type Feel =
  | "calm"
  | "curious"
  | "happy"
  | "wink"
  | "surprised"
  | "love"
  | "proud"
  | "sleepy"
  | "shy"
  | "peek"
  | "oops"
  | "celebrate"
  // While talking with someone: listening, thinking (Apex), talking (Ally).
  | "listen"
  | "think"
  | "talk";
/** Where a conversation with the twins is (use-novi.ts). */
export type TalkPhase = "idle" | "waiting" | "asking" | "listening" | "thinking" | "speaking";
/** How each twin looks in each part of a conversation. Idle and waiting leave them to themselves. */
const IN_TALK: Partial<Record<TalkPhase, Record<"ally" | "apex", Feel>>> = {
  asking: { ally: "listen", apex: "listen" },
  listening: { ally: "listen", apex: "listen" },
  thinking: { ally: "curious", apex: "think" },
  speaking: { ally: "talk", apex: "calm" },
};
type Twin = "ally" | "apex";
/** A moment of a little scene: after `at` ms, a twin (or both) feels something for `ms`. */
type Beat = [at: number, who: Twin | "both", feel: Feel, ms: number];

/** Little scenes they play now and then, when nobody is busy with the page. */
const IDLE: Beat[][] = [
  // Ally winks at Apex, who giggles back.
  [
    [0, "ally", "wink", 900],
    [500, "apex", "happy", 1100],
  ],
  // They giggle together.
  [[0, "both", "happy", 1300]],
  // Apex wonders about something; Ally is curious too.
  [
    [0, "apex", "curious", 1600],
    [600, "ally", "curious", 1100],
  ],
  // A moment of fondness.
  [[0, "both", "love", 1700]],
  // Apex is proud of its light, and Ally of Apex.
  [
    [0, "apex", "proud", 1500],
    [400, "ally", "happy", 1000],
  ],
  // Something surprises them, then they laugh about it.
  [
    [0, "both", "surprised", 650],
    [700, "both", "happy", 1000],
  ],
];
/** Asleep after this long with nothing happening on the page. */
const SLEEP_AFTER = 25000;

/**
 * Runs the twins' feelings in one logo: what the form is doing (a password makes them shy), the
 * cues from the form, a conversation with them, little scenes when nothing is happening, the mouse
 * coming near or clicking them, and falling asleep when the page is left alone.
 */
export function startFeelings(svg: SVGSVGElement): {
  stop: () => void;
  talk: (phase: TalkPhase) => void;
} {
  const twins = {
    ally: svg.querySelector<SVGGElement>('[data-twin="ally"]')!,
    apex: svg.querySelector<SVGGElement>('[data-twin="apex"]')!,
  };
  /** How each twin feels because of the field in use: shy while a password is typed, and so on. */
  const byField: Record<Twin, Feel> = { ally: "calm", apex: "calm" };
  /** The feeling they show when nothing passing is going on: asleep, talking, or as the field says. */
  const base: Record<Twin, Feel> = { ally: "calm", apex: "calm" };
  let phase: TalkPhase = "idle";
  /** A passing feeling, which wins over the base one until it ends. */
  const passing: Partial<Record<Twin, Feel>> = {};
  const ends: Partial<Record<Twin, number>> = {};
  const timers = new Set<number>();
  let lastActive = Date.now();
  let asleep = false;
  let lastHover = 0;

  const later = (ms: number, run: () => void) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };
  const show = () => {
    const talking = IN_TALK[phase];
    for (const who of ["ally", "apex"] as const)
      base[who] = asleep ? "sleepy" : (talking?.[who] ?? byField[who]);
    for (const who of ["ally", "apex"] as const)
      twins[who].dataset.feel = passing[who] ?? base[who];
  };
  function feel(who: Twin | "both", what: Feel, ms: number) {
    for (const one of who === "both" ? (["ally", "apex"] as const) : [who]) {
      passing[one] = what;
      window.clearTimeout(ends[one]);
      ends[one] = window.setTimeout(() => {
        delete passing[one];
        show();
      }, ms);
    }
    show();
  }
  const play = (scene: Beat[]) =>
    scene.forEach(([at, who, what, ms]) => later(at, () => feel(who, what, ms)));
  const busy = () => passing.ally || passing.apex || base.ally !== "calm" || base.apex !== "calm";

  /** Wakes them, surprised, if they were asleep. */
  function active() {
    lastActive = Date.now();
    if (!asleep) return;
    asleep = false;
    show();
    play([
      [0, "both", "surprised", 700],
      [750, "both", "happy", 1000],
    ]);
  }

  /** The field in use decides the base feeling: a password makes them shy, Ally peeks when it is shown. */
  function onFocus() {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      // The Show button belongs to the password field before it.
      const input =
        active instanceof HTMLInputElement
          ? active
          : active?.previousElementSibling instanceof HTMLInputElement
            ? active.previousElementSibling
            : null;
      if (input?.autocomplete.includes("password")) {
        byField.ally = input.type === "password" ? "shy" : "peek";
        byField.apex = "shy";
      } else if (input) {
        byField.ally = byField.apex = "curious";
      } else {
        byField.ally = byField.apex = "calm";
      }
      show();
    });
  }

  function onCue(event: Event) {
    active();
    const mood = (event as CustomEvent<TwinsMood>).detail;
    if (mood === "yay") feel("both", "celebrate", 1800);
    // Sympathy, then encouragement.
    else
      play([
        [0, "both", "oops", 1000],
        [1000, "both", "happy", 900],
      ]);
  }

  function onHover() {
    if (busy() || Date.now() - lastHover < 5000) return;
    lastHover = Date.now();
    feel("both", "love", 1500);
  }
  function onClick(event: MouseEvent) {
    const who = (event.target as Element).closest<SVGGElement>("[data-twin]")?.dataset.twin;
    if (who === "apex") feel("apex", "proud", 1300);
    else if (who === "ally") feel("ally", "happy", 1200);
  }

  // Now and then, a little scene, or sleep.
  const tick = window.setInterval(() => {
    if (document.hidden) return;
    if (!asleep && Date.now() - lastActive > SLEEP_AFTER && !busy()) {
      asleep = true;
      show();
    }
  }, 1000);
  const idle = () => {
    later(6500 + Math.random() * 4000, () => {
      if (!document.hidden && !asleep && !busy())
        play(IDLE[Math.floor(Math.random() * IDLE.length)]);
      idle();
    });
  };
  // The first scene, once they have walked in.
  later(3200, () => play(IDLE[0]));
  idle();
  show();

  const events: [EventTarget, string, EventListener][] = [
    [window, "pointermove", active],
    [window, "keydown", active],
    [document, "focusin", onFocus],
    [document, "focusout", onFocus],
    [document, "click", onFocus],
    [window, TWINS_EVENT, onCue],
    [svg, "pointerenter", onHover],
    [svg, "click", onClick as EventListener],
  ];
  events.forEach(([target, name, run]) => target.addEventListener(name, run));
  return {
    stop() {
      events.forEach(([target, name, run]) => target.removeEventListener(name, run));
      timers.forEach((timer) => window.clearTimeout(timer));
      Object.values(ends).forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(tick);
    },
    talk(next) {
      if (next === phase) return;
      phase = next;
      // A conversation keeps them awake.
      if (next !== "idle") active();
      show();
    },
  };
}
