// What a scene can show. A lesson's scenes are written as data, see README.md in this folder.

/** Words from the narration. The thing appears when they are spoken. Without it, it is there from the start. */
type Cue = { at?: string };

export type Tone = "navy" | "teal" | "amber" | "red" | "green" | "grey";

export type Item = Cue & { icon?: string; title: string; text?: string; tone?: Tone };

export type Node = Cue & {
  id: string;
  /** The middle, on a canvas of 1920 × 1080. Keep y between 220 and 1000. */
  x: number;
  y: number;
  w?: number;
  h?: number;
  text: string;
  sub?: string;
  icon?: string;
  kind?: "box" | "gate" | "person" | "label";
  tone?: Tone;
  /** Small badge on the corner, such as "Accountable". */
  badge?: string;
  badgeAt?: string;
};

export type Edge = Cue & {
  from: string;
  to: string;
  label?: string;
  tone?: Tone;
  dash?: boolean;
  /** Corners on the way. Leave it out for a straight line, or one with a bend if the boxes aren't in line. */
  via?: [number, number][];
  /** Leaves and arrives at the sides, also when the boxes are above each other. */
  side?: boolean;
  /** Moves the end points, to keep two arrows between the same boxes apart. */
  shift?: number;
  /** Where the label is, from 0 to 1 of the way. */
  labelAt?: number;
  /** Dots keep moving along it. */
  flow?: boolean;
};

export type Scene = { title: string; tag?: string } & (
  | { type: "cover"; number: string; part: string; objective: string; icon: string }
  | { type: "graph"; nodes: Node[]; edges: Edge[]; legend?: { text: string; dash?: boolean; tone?: Tone }[] }
  | { type: "tiles"; columns: number; items: Item[]; footer?: Item }
  | { type: "compare"; left: Panel; right: Panel; footer?: Item }
  | { type: "layers"; items: (Item & { source?: string })[] }
  | { type: "lanes"; lanes: (Item & { steps: string[] })[]; base: Item }
  | { type: "matrix"; factors: Item[]; mark: [number, number]; markAt: string; bandsAt: string }
  | { type: "funnel"; universe: string; universeAt: string; sample: string; sampleAt: string; items: Item[] }
  | { type: "score"; pass: number; fail: number; none: number; noneAt?: string; scoreAt: string; result: string; items: Item[] }
  | { type: "gauge"; target: number; value: number; targetAt: string; valueAt: string; result: string; items: Item[] }
  | { type: "dashboard"; cards: (Item & { value: string; formula: string })[]; path: string[]; pathAt: string }
  | { type: "table"; head: string[]; rows: (Cue & { cells: string[] })[] }
  | { type: "example"; example: Item; facts: Item[]; inovaare?: Item }
  | { type: "question"; question: string; options: { text: string; right?: boolean; because?: string }[] }
  | { type: "match"; question: string; pairs: [string, string][] }
);

type Panel = Cue & { title: string; icon: string; tone: Tone; items: Item[] };

export type Step = {
  title: string;
  /** Everything the voice says. In a question, "|" is the pause in which the learner thinks. */
  say: string;
  scene: Scene;
};

export type Lesson = { slug: string; title: string; summary: string; steps: Step[] };

/** A word and when it is spoken, in milliseconds from the start of the video. */
export type Word = { text: string; start: number; end: number };

export type VideoProps = {
  scene: Scene;
  words: Word[];
  audio: { file: string; start: number }[];
  /** When the thinking pause starts and ends. */
  pause: [number, number] | null;
  length: number;
};

const letters = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** When the words are spoken, in milliseconds, or null if they aren't. */
export function spokenAt(words: Word[], cue: string) {
  const wanted = letters(cue);
  let all = "";
  const starts: number[] = [];
  for (const word of words) {
    const text = letters(word.text);
    for (let i = 0; i < text.length; i++) starts.push(i === 0 ? word.start : -1);
    all += text;
  }
  for (let i = all.indexOf(wanted); i >= 0; i = all.indexOf(wanted, i + 1)) {
    if (starts[i] >= 0) return starts[i];
  }
  return null;
}

/** Every cue in a scene, to check that the narration has them. */
export function cuesOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(cuesOf);
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) =>
    typeof inner === "string" && /^at$|At$/.test(key) ? [inner] : cuesOf(inner),
  );
}
