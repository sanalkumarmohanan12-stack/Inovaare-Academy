import { TWINS_EVENT, TWINS_TALK_EVENT, type TwinsMood } from "./twins-events";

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
  // Waving hello, with a little hand beside the head.
  | "wave"
  // Holding something up over the head, as when carrying the Library's signs in.
  | "carry"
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
export type Twin = "ally" | "apex";
/** A moment of a little scene: after `at` ms, a twin (or both) feels something for `ms`. */
type Beat = [at: number, who: Twin | "both", feel: Feel, ms: number];

/** Little scenes they play now and then, when nobody is busy with the page. */
const IDLE: Beat[][] = [
  // Ally waves at the person; Apex smiles.
  [
    [0, "ally", "wave", 1700],
    [300, "apex", "happy", 1200],
  ],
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
/**
 * How the whole logo moves for a big moment, drawn by twins.module.css from the logo's data-move:
 * it grows and wiggles to greet, nods to say "let's go", dances when a lesson is done, and jumps for
 * joy at a certificate.
 */
type Move = "greet" | "nod" | "dance" | "cheer";
const MOVES: Record<Move, number> = { greet: 2400, nod: 900, dance: 2600, cheer: 3400 };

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
  cue: (mood: TwinsMood) => void;
  feel: (who: Twin | "both", what: Feel, ms: number) => void;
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

  /** Moves the whole logo for a moment. */
  let moveEnds = 0;
  function move(what: Move) {
    window.clearTimeout(moveEnds);
    // Starts the animation again if the same move is still going.
    delete svg.dataset.move;
    void svg.getBoundingClientRect();
    svg.dataset.move = what;
    moveEnds = window.setTimeout(() => delete svg.dataset.move, MOVES[what]);
  }

  function onCue(event: Event) {
    cue((event as CustomEvent<TwinsMood>).detail);
  }
  function cue(mood: TwinsMood) {
    active();
    if (mood === "yay") feel("both", "celebrate", 1800);
    // Hello: the logo grows, and they wave at the person, one after the other.
    else if (mood === "hello") {
      move("greet");
      play([
        [0, "both", "surprised", 350],
        [350, "ally", "wave", 2000],
        [650, "apex", "wave", 1800],
        [2450, "both", "happy", 900],
      ]);
    }
    // A lesson starts: a nod, and they are curious what comes.
    else if (mood === "start") {
      move("nod");
      play([
        [0, "both", "happy", 700],
        [700, "both", "curious", 1200],
      ]);
    }
    // A right answer: a giggle, and Apex is proud.
    else if (mood === "right")
      play([
        [0, "both", "happy", 1200],
        [400, "apex", "proud", 1100],
      ]);
    // A lesson finished, or an assessment passed: a little dance.
    else if (mood === "done" || mood === "passed") {
      move("dance");
      play([
        [0, "both", "celebrate", 2200],
        [2200, "both", "love", 1300],
      ]);
    }
    // A certificate: they can't believe it, jump for joy for a good while, wave, then glow with pride.
    else if (mood === "certificate") {
      move("cheer");
      play([
        [0, "both", "surprised", 600],
        [600, "both", "celebrate", 2800],
        [3400, "ally", "wave", 1600],
        [3400, "apex", "love", 1600],
        [5000, "apex", "proud", 1400],
        [5000, "ally", "happy", 1400],
      ]);
    }
    // Sympathy, then encouragement.
    else
      play([
        [0, "both", "oops", 1000],
        [1000, "both", "happy", 900],
      ]);
  }

  /** A conversation with the twins in the corner, which this logo shows too. */
  function onTalk(event: Event) {
    talk((event as CustomEvent<TalkPhase>).detail);
  }
  function talk(next: TalkPhase) {
    if (next === phase) return;
    // Got it: a nod when they start to answer.
    if (next === "speaking" && phase === "thinking") move("nod");
    phase = next;
    if (next === "idle") delete svg.dataset.talk;
    else svg.dataset.talk = next;
    // A conversation keeps them awake.
    if (next !== "idle") active();
    show();
  }

  function onHover() {
    if (busy() || Date.now() - lastHover < 5000) return;
    lastHover = Date.now();
    if (Math.random() < 0.5) feel("both", "love", 1500);
    else
      play([
        [0, "ally", "wave", 1500],
        [250, "apex", "wave", 1300],
      ]);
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
    [window, TWINS_TALK_EVENT, onTalk],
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
      window.clearTimeout(moveEnds);
      delete svg.dataset.move;
      delete svg.dataset.talk;
    },
    talk,
    cue,
    feel,
  };
}
