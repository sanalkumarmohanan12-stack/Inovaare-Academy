// Turns the simple scenes of the admin page into cartoons. It decides where people stand and when things happen.
import type { Actor, Bubble, Card, Scene } from "./cartoon/scene";
import type { Pose, Who } from "./cartoon/people";
import type { SetName } from "./cartoon/sets";
import type { ThingName } from "./cartoon/things";
import { spokenAt, type Tone, type Word } from "./src/scene";
import type { PEOPLE, PLACES, POSES, Point, SimpleScene, THINGS } from "../src/lib/studio/scene";

// If a name is missing in `cartoon/`, this doesn't type-check.
type Known<A extends B, B> = A;
export type Checked = [
  Known<keyof typeof PEOPLE, Who>,
  Known<keyof typeof PLACES, SetName>,
  Known<keyof typeof THINGS, ThingName>,
  Known<keyof typeof POSES, Pose>,
];

const TONES: Tone[] = ["navy", "teal", "amber", "green", "red"];

/** Finds moments in the recording. A cue is always words that are really spoken at that moment. */
function timing(words: Word[]) {
  /** The words from here on, as many as it takes to mean only this moment. */
  const cueAt = (index: number) => {
    const at = Math.max(0, Math.min(words.length - 1, index));
    for (let length = 2; length < 30; length++) {
      const text = words.slice(at, at + length).map((w) => w.text).join(" ");
      if (spokenAt(words, text) === words[at].start) return text;
    }
    return words[0].text;
  };
  const indexOf = (cue: string | null | undefined) => {
    const at = cue ? spokenAt(words, cue) : null;
    return at === null ? -1 : words.findIndex((w) => w.start === at);
  };
  return {
    cueAt,
    indexOf,
    /** Moments for things that appear one after the other. What has no words of its own comes between its neighbours. */
    inOrder(wanted: (string | null | undefined)[], from = 0.12) {
      const least = 3; // Words between two moments.
      const found = wanted.map(indexOf);
      const result: number[] = [];
      found.forEach((own, i) => {
        const before = i === 0 ? -least : result[i - 1];
        const next = found.findIndex((f, k) => k > i && f > before);
        const end = next < 0 ? words.length * 0.96 : found[next];
        const places = (next < 0 ? found.length : next) - i;
        const start = i === 0 ? words.length * from : before;
        const at = own > before ? own : Math.round(start + (end - start) / (i === 0 ? places : places + 1) * (i === 0 ? 0 : 1));
        result.push(Math.min(words.length - 1, Math.max(at, before + least)));
      });
      return result.map(cueAt);
    },
  };
}

type Place = { one: number; two: [number, number]; three: [number, number, number]; y?: number; pose?: Pose; front?: boolean };
/** Where people stand in each place, so that they aren't behind the furniture. */
const PLACE: Record<keyof typeof PLACES, Place> = {
  office: { one: 870, two: [560, 1180], three: [400, 870, 1340] },
  desk: { one: 870, two: [870, 1400], three: [870, 1400, 330], pose: "type" },
  meeting: { one: 560, two: [520, 1220], three: [360, 870, 1380] },
  server: { one: 640, two: [560, 1200], three: [400, 870, 1340] },
  clinic: { one: 770, two: [770, 1230], three: [770, 1230, 260] },
  home: { one: 800, two: [800, 1390], three: [800, 1390, 300], pose: "type" },
  cafe: { one: 460, two: [460, 1250], three: [330, 1170, 1560] },
  elevator: { one: 870, two: [520, 1200], three: [400, 870, 1380], y: 780 },
};

export function toCartoon(title: string, scene: SimpleScene, words: Word[], label: [string, string]): Scene {
  const at = timing(words);
  const cards = (points: Point[], from?: number): (Card & { at: string })[] => {
    const cues = at.inOrder(points.map((p) => p.cue ?? p.title), from);
    return points.map((p, i) => ({
      title: p.title,
      ...(p.text && { text: p.text }),
      ...(p.thing && { thing: p.thing }),
      tone: TONES[i % TONES.length],
      at: cues[i],
    }));
  };

  switch (scene.look) {
    case "opening":
      return { type: "opening", title, number: label[0], part: label[1], objective: scene.text, thing: scene.thing };

    case "presenter": {
      const list = cards(scene.points);
      // One card after the other while they are few, and two columns when there are many.
      return { type: "host", title, who: scene.who, columns: list.length > 4 ? 2 : 1, cards: list };
    }

    case "steps":
      return { type: "road", title, who: scene.who, stops: cards(scene.points, 0.08) };

    case "circle":
      return { type: "orbit", title, who: scene.who, items: cards(scene.points) };

    case "compare": {
      const side = (from: typeof scene.left, cue: string) => ({
        title: from.title, right: from.right, set: from.place, who: from.who, pose: from.pose, mood: from.mood, at: cue,
      });
      const { left, right } = scene;
      const wanted = [left.cue ?? left.title, ...left.lines, right.cue ?? right.title, ...right.lines];
      const cues = at.inOrder(wanted, 0.04);
      const lines = (texts: string[], from: number) => texts.map((text, i) => ({ title: text, at: cues[from + i] }));
      return {
        type: "split", title,
        left: { ...side(left, cues[0]), lines: lines(left.lines, 1) },
        right: { ...side(right, cues[left.lines.length + 1]), lines: lines(right.lines, left.lines.length + 2) },
      };
    }

    case "story": {
      const spots = PLACE[scene.place];
      const count = scene.people.length;
      const xs = count === 1 ? [spots.one] : count === 2 ? spots.two : spots.three;
      const scale = 0.88;
      const later = (cue: string | null | undefined) => {
        const index = at.indexOf(cue);
        return at.cueAt(index >= 0 ? index : Math.round(words.length * 0.6));
      };
      const people: Actor[] = scene.people.map((p, i) => ({
        who: p.who,
        x: xs[i],
        ...(spots.y && { y: spots.y }),
        scale,
        // Behind the desk, hands are on the keyboard unless something else was asked for.
        pose: i === 0 && p.pose === "rest" && spots.pose ? spots.pose : p.pose,
        mood: p.mood,
        ...(p.pose === "phone" && { holds: "phone" as const }),
        ...(p.pose === "read" && { holds: "chart" as const }),
        ...(p.later && {
          moves: [
            {
              at: later(p.later.cue),
              mood: p.later.mood,
              pose: p.later.pose,
              holds: p.later.pose === "phone" ? "phone" : p.later.pose === "read" ? "chart" : null,
            },
          ],
        }),
      }));
      const talking = scene.people.map((p, i) => ({ ...p, i })).filter((p) => p.says);
      const cues = at.inOrder(talking.map((p) => p.saysCue ?? p.says), 0.15);
      const bubbles: Bubble[] = talking.map((p, k) => {
        const x = xs[p.i];
        // Beside the head, on the side with more room.
        const free = x < 870 ? 1 : -1;
        const wide = Math.min(520, p.says!.length * 19 + 64) / 2;
        const middle = Math.max(wide + 20, Math.min(1720 - wide, x + free * 110));
        return {
          x: middle, y: 92, to: [x + free * 42, 236], text: p.says!, who: p.who, at: cues[k],
          ...(cues[k + 1] && { untilAt: cues[k + 1] }),
        };
      });
      return { type: "story", title, set: scene.place, people, bubbles, notes: cards(scene.points, 0.3) };
    }
  }
}
