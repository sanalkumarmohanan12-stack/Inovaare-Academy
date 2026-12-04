// What a cartoon can show. The plan is data, like in `src/scene.ts`: everything happens when the voice says its cue.
import type { Scene as Panel, Tone, VideoProps as PanelVideo } from "../src/scene";
import type { Mood, Pose, Who } from "./people";
import type { SetName } from "./sets";
import type { ThingName } from "./things";

type Cue = { at?: string };

/** Something a person does from a moment on. */
export type Move = { at: string; pose?: Pose; mood?: Mood; /** Walks there. */ x?: number; holds?: ThingName | null };

export type Actor = {
  who: Who;
  /** Where they stand, from 0 to 1740. */
  x: number;
  /** Where their feet are. 800 if left out. */
  y?: number;
  scale?: number;
  pose?: Pose;
  mood?: Mood;
  holds?: ThingName;
  moves?: Move[];
  /** Comes in from the nearest side. Without it, the person is there from the start. */
  at?: string;
  /** The person says everything: the mouth follows the voice. */
  voice?: boolean;
  /** Is in front of the desk or table of the place. */
  front?: boolean;
};

export type Prop = Cue & { thing: ThingName; x: number; y: number; size?: number; untilAt?: string; /** Flies there from here. */ from?: [number, number] };

export type Bubble = Cue & {
  /** The middle of the bubble, and what its tail points to. */
  x: number;
  y: number;
  to: [number, number];
  text: string;
  untilAt?: string;
  /** A thought has little circles instead of a tail. */
  thought?: boolean;
  /** Who says it. Their mouth moves for a moment. */
  who?: Who;
};

export type Card = Cue & { thing?: ThingName; title: string; text?: string; tone?: Tone };

export type Scene = { title: string; tag?: string } & (
  | { type: "opening"; number: string; part: string; objective: string; thing: ThingName }
  | {
      type: "story";
      set: SetName;
      people?: Actor[];
      things?: Prop[];
      bubbles?: Bubble[];
      /** A card at the bottom of the picture, the last one that was mentioned. */
      notes?: (Card & { at: string })[];
      /** Darkens the picture, for a bad moment. */
      darkAt?: string;
    }
  | { type: "host"; who?: Who; columns?: 1 | 2; cards: Card[]; moves?: Move[]; footer?: Card }
  | { type: "orbit"; who: Who; mood?: Mood; items: Card[]; middleAt?: string; left?: string; right?: string }
  | { type: "split"; left: Side; right: Side; footer?: Card }
  | { type: "road"; who?: Who; stops: (Card & { at: string })[] }
);

export type Side = Cue & {
  title: string;
  right?: boolean;
  set: SetName;
  who: Who;
  pose?: Pose;
  mood?: Mood;
  holds?: ThingName;
  thing?: ThingName;
  lines: Card[];
};

/** A question the learner answers in the player. Its picture is a scene without its title. */
export type Quiz = {
  /** Said after the answer. */
  because: string;
} & (
  | { type: "choice"; options: { text: string; right?: boolean }[] }
  | { type: "sort"; groups: [string, string]; items: { text: string; group: 0 | 1 }[] }
  | { type: "spot"; spots: { name: string; because: string; /** Left, top, right, bottom, on the picture. */ area: [number, number, number, number] }[] }
);

export type Step =
  | { title: string; say: string; scene: Scene | Panel; quiz?: undefined }
  | { title: string; say: string; quiz: Quiz; scene?: Scene };

export type Lesson = { slug: string; title: string; summary: string; passMark?: number; steps: Step[] };
export type Part = { module: string; lessons: Lesson[] };
export type VideoProps = Omit<PanelVideo, "scene"> & { scene: Scene | Panel; /** Only the picture, for a question. */ bare?: boolean };
