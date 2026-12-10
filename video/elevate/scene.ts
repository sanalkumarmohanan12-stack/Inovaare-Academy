// The "Elevate" look: wide motion graphics (2.6 : 1, the shape of the lesson player's stage) for the domain course.
// A lesson's scenes are written as data, like src/scene.ts, and everything appears when the voice says its cue.
import type { Word } from "../src/scene";
import type { PicName } from "./pictures";

export type { PicName };

export type { Word };

/** Words from the narration. The thing appears when they are spoken. Without it, it comes in with the title. */
export type Cue = { at?: string };

export type Tone = "blue" | "teal" | "amber" | "violet" | "green" | "rose" | "slate";

/** A card: an icon, a title and a line of text. */
/** `pic`, a 3D picture from elevate/pictures.ts, takes the place of the icon. */
export type Chip = Cue & { icon?: string; pic?: PicName; title: string; text?: string; tone?: Tone };

/** A number that counts up when it is said. */
export type Stat = Cue & { value: number; decimals?: number; prefix?: string; suffix?: string; label: string; tone?: Tone };

type Panel = Cue & { title: string; icon: string; tone: Tone; items: Chip[] };

/** A 3D picture on the stage, placed by its centre in the 2496 × 960 picture. The title takes the top 230. */
export type Spot = Cue & {
  pic: PicName;
  x: number;
  y: number;
  /** Its width, 200 if not given. */
  size?: number;
  label?: string;
  sub?: string;
  tone?: Tone;
  /** When it is said, the picture greys out, such as a provider outside the network. */
  out?: string;
  /** When it is said, the picture leaves. */
  gone?: string;
  /** A small picture that pops up on its corner, such as check or cross. */
  badge?: Cue & { pic: PicName };
};

/** A line between two spots (their numbers in `spots`). `carry` sends a small picture along it, again and again. */
export type Link = Cue & { from: number; to: number; label?: string; tone?: Tone; dash?: boolean; carry?: PicName; bend?: number; gone?: string };

/** A dashed area behind spots, such as "In network". */
export type Zone = Cue & { x: number; y: number; w: number; h: number; label: string; tone?: Tone };

export type Scene = {
  title: string;
  /** Above the title, such as "Module 01 · Scene 1". */
  kicker: string;
  /** A pill beside the title, such as "Fictional". */
  tag?: string;
  /** The source of a number, at the bottom right. */
  source?: string;
} & (
  | { type: "orbit"; hub: Chip; nodes: (Chip & { flow?: "in" | "out"; missing?: boolean })[]; stats?: Stat[] }
  | { type: "journey"; stops: Chip[]; branches?: (Chip & { from: number })[]; traveller?: { icon: string; label: string } }
  | { type: "chain"; links: Chip[]; loop?: Cue & { from: number; to: number; label: string }; escalate?: Chip & { from: number } }
  | { type: "stack"; layers: (Chip & { note?: string })[] }
  | { type: "stairs"; steps: Chip[]; label?: string }
  | { type: "split"; left: Panel; right: Panel; verdict?: Chip }
  | { type: "venn"; sets: Chip[]; overlap: Chip; side: Chip[] }
  | { type: "bars"; bars: (Cue & { label: string; value: number; display: string; rate?: string; tone?: Tone; apart?: boolean })[]; note: Chip }
  | { type: "grid100"; marked: number; markAt: string; label: string; facts: Chip[] }
  | { type: "sample"; universe: string; universeAt: string; sample: number; sampleAt: string; gates: Chip[]; facts: Chip[] }
  | { type: "formula"; rows: (Cue & { parts: string[]; result: string; resultAt?: string; tone?: Tone })[]; apart?: Chip & { after: number }; note?: Chip }
  | { type: "heat"; from: [number, number]; to: [number, number]; fromAt: string; toAt: string; facts: Chip[] }
  | { type: "trend"; points: number[]; threshold: number; thresholdAt: string; dropAt: string; labels: Chip[] }
  | { type: "table"; head: string[]; rows: (Cue & { cells: string[]; flag?: boolean })[]; flagAt?: string; footer?: Chip }
  | { type: "tree"; nodes: (Chip & { id: string; parent?: string; level: number; dotted?: boolean; missing?: boolean })[]; ring?: Cue & { label: string } }
  | { type: "timeline"; lanes: (Chip & { months: number[] })[]; incident?: Cue & { month: number; title: string; lane: number } }
  | { type: "decision"; before?: Chip[]; gate: Chip; outcomes: Chip[]; back?: Cue & { label: string } }
  | { type: "cards"; cards: (Chip & { big?: string; mystery?: boolean })[]; revealAt?: string; footer?: Chip }
  | { type: "profile"; pic?: PicName; name: string; sub: string; stats: Stat[]; tiles: Chip[]; word: Cue & { text: string } }
  | { type: "quad"; quadrants: Chip[]; focus: Chip & { fields: [string, string][] }; stamp?: Cue & { text: string } }
  | { type: "stage"; spots: Spot[]; links?: Link[]; zones?: Zone[]; notes?: (Chip & { x: number; y: number; w?: number })[]; stats?: Stat[] }
  | { type: "compare"; rows: string[]; columns: (Chip & { cells: string[] })[]; note?: Chip }
  | { type: "lanes"; lanes: (Chip & { chips: (Cue & { title: string })[] })[]; footer?: Chip }
);

export type Step = { title: string; say: string; scene: Scene };
export type Lesson = { slug: string; title: string; summary: string; steps: Step[] };
export type Part = { module: string; lessons: Lesson[] };

export type VideoProps = {
  scene: Scene;
  words: Word[];
  audio: { file: string; start: number }[];
  pause: [number, number] | null;
  length: number;
  bare?: boolean;
};

export const WIDTH = 2496;
export const HEIGHT = 960;
