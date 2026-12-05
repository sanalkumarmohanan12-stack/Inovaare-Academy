import { z } from "zod";

// What an animated step shows, in a form that people can fill in and Claude can write. Positions and timing aren't
// part of it: `video/studio.ts` works them out. The browser, the server and the video builder use this file.

export const PEOPLE = {
  ava: "Ava",
  raj: "Raj",
  lena: "Lena",
  omar: "Omar",
  amina: "Amina",
  ben: "Ben",
  maria: "Maria",
  nurse: "Nurse",
  doctor: "Doctor",
  thief: "Thief",
} as const;

export const PLACES = {
  office: "Office",
  desk: "Desk",
  meeting: "Meeting room",
  server: "Server room",
  clinic: "Clinic",
  home: "Home",
  cafe: "Café",
  elevator: "Elevator",
} as const;

export const THINGS = {
  alert: "Warning",
  badEnvelope: "Bad email",
  bell: "Bell",
  calendar: "Calendar",
  camera: "Camera",
  card: "ID card",
  chart: "Health record",
  clock: "Clock",
  cloud: "Cloud",
  coffee: "Coffee",
  cross: "Cross",
  envelope: "Email",
  eye: "Eye",
  fish: "Phishing",
  folder: "Folder",
  gavel: "Law",
  globe: "Internet",
  heart: "Heart",
  hospital: "Hospital",
  house: "House",
  key: "Key",
  laptop: "Laptop",
  lock: "Lock",
  lockedLaptop: "Locked laptop",
  magnifier: "Search",
  medal: "Medal",
  money: "Money",
  office: "Office building",
  openLock: "Open lock",
  people: "People",
  phone: "Phone",
  pill: "Medicine",
  printer: "Printer",
  question: "Question",
  robot: "AI robot",
  scroll: "Document",
  shield: "Shield",
  shredder: "Shredder",
  talk: "Talking",
  tick: "Tick",
  trash: "Trash can",
  usb: "USB stick",
  wifi: "Wi-Fi",
} as const;

export const MOODS = {
  happy: "Happy",
  calm: "Calm",
  worried: "Worried",
  shocked: "Shocked",
  angry: "Angry",
  sly: "Sly",
} as const;

export const POSES = {
  rest: "Standing",
  open: "Explaining",
  think: "Thinking",
  phone: "On the phone",
  type: "Typing",
  read: "Reading",
  point: "Pointing",
  stop: "Stop sign",
  shock: "Hands up",
  cheer: "Cheering",
  fold: "Arms folded",
  wave: "Waving",
} as const;

export const LOOKS = {
  presenter: {
    name: "Presenter",
    text: "Someone explains, and cards with pictures appear",
  },
  story: { name: "Story", text: "People in a place, with speech bubbles" },
  compare: { name: "Compare", text: "The wrong way and the right way, side by side" },
  steps: { name: "Steps", text: "Someone walks from step to step" },
  circle: { name: "Around a person", text: "Things that belong to someone" },
  opening: { name: "Opening", text: "Ava with a big title" },
} as const;

const keys = <T extends Record<string, unknown>>(all: T) =>
  z.enum(Object.keys(all) as [keyof T & string, ...(keyof T & string)[]]);

const who = keys(PEOPLE);
const thing = keys(THINGS);
const place = keys(PLACES);
const mood = keys(MOODS);
const pose = keys(POSES);

/** The words of the script at which something happens. If the script doesn't have them, the video builder picks a moment. */
const cue = z.string().max(80).nullish();

const pointSchema = z.object({
  title: z.string().trim().max(60),
  text: z.string().trim().max(110).nullish(),
  thing: thing.nullish(),
  cue,
});
export type Point = z.infer<typeof pointSchema>;

const personSchema = z.object({
  who,
  mood: mood.default("happy"),
  pose: pose.default("rest"),
  /** In a speech bubble. */
  says: z.string().trim().max(60).nullish(),
  saysCue: cue,
  /** How the person feels later. */
  later: z.object({ mood, pose, cue }).nullish(),
});
export type Person = z.infer<typeof personSchema>;

const sideSchema = z.object({
  right: z.boolean(),
  title: z.string().trim().max(40),
  place,
  who,
  mood: mood.default("happy"),
  pose: pose.default("rest"),
  lines: z.array(z.string().trim().max(60)).max(3),
  cue,
});
export type Side = z.infer<typeof sideSchema>;

const points = z.array(pointSchema).max(8);

/** How many points fit on the screen. */
export const ROOM = { presenter: 5, story: 4, steps: 5, circle: 8 } as const;

export const simpleSceneSchema = z.discriminatedUnion("look", [
  z.object({ look: z.literal("opening"), thing, text: z.string().trim().max(130) }),
  z.object({ look: z.literal("presenter"), who, points }),
  z.object({ look: z.literal("story"), place, people: z.array(personSchema).max(3), points }),
  z.object({ look: z.literal("compare"), left: sideSchema, right: sideSchema }),
  z.object({ look: z.literal("steps"), who, points }),
  z.object({ look: z.literal("circle"), who, points }),
]);
export type SimpleScene = z.infer<typeof simpleSceneSchema>;
export type Look = SimpleScene["look"];

/** What an author still has to fill in, or null. */
export function missingIn(scene: SimpleScene): string | null {
  switch (scene.look) {
    case "opening":
      return scene.text ? null : "Write the line below the title";
    case "story":
      if (scene.people.length === 0) return "Add a person to the story";
      return scene.points.some((p) => !p.title) ? "Give every point a title" : null;
    case "compare":
      return scene.left.title && scene.right.title ? null : "Give both sides a title";
    default: {
      const least = scene.look === "presenter" ? 1 : 3;
      if (scene.points.length < least) {
        return `This look needs at least ${least === 1 ? "one point" : `${least} points`}`;
      }
      if (scene.points.length > ROOM[scene.look]) return `Only ${ROOM[scene.look]} points fit here`;
      return scene.points.some((p) => !p.title) ? "Give every point a title" : null;
    }
  }
}

const HINTS: [RegExp, keyof typeof THINGS][] = [
  [/password|passcode|access/i, "key"],
  [/phish|scam|fake/i, "fish"],
  [/e-?mail|message|letter/i, "envelope"],
  [/encrypt|secure|protect|privacy|confidential/i, "lock"],
  [/breach|danger|risk|warning|careful/i, "alert"],
  [/report|tell|speak up|notify/i, "bell"],
  [/law|rule|regulation|legal|penalt/i, "gavel"],
  [/policy|procedure|document|contract|form/i, "scroll"],
  [/money|fraud|pay|bill|cost|claim/i, "money"],
  [/member|patient|team|people|employee|colleague|staff/i, "people"],
  [/health|care|treatment/i, "heart"],
  [/medic|drug|prescription/i, "pill"],
  [/hospital|clinic|provider/i, "hospital"],
  [/phone|call/i, "phone"],
  [/laptop|computer|screen|system|device/i, "laptop"],
  [/day|date|deadline|schedule|year/i, "calendar"],
  [/time|hour|minute|quick/i, "clock"],
  [/\bAI\b|robot|automat/i, "robot"],
  [/website|internet|online/i, "globe"],
  [/audit|check|review|search|find/i, "magnifier"],
  [/file|record|folder/i, "folder"],
  [/meeting|discuss|talk|conversation/i, "talk"],
  [/question|ask|why/i, "question"],
  [/print/i, "printer"],
  [/office|company|business/i, "office"],
];
export const thingFor = (text: string) => HINTS.find(([words]) => words.test(text))?.[1] ?? "tick";

const sentencesOf = (text: string) =>
  (text.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter((s) => /[a-z]/i.test(s));

/** Cuts at a word, without the punctuation at the end. */
function short(text: string, max: number) {
  const words = text
    .replace(/^(and|so|but|then|now|also|first|second|third|finally|next)\b,?\s*/i, "")
    .replace(/[.!?,;:]+$/, "")
    .split(/\s+/);
  let result = "";
  for (const word of words) {
    if (result.length + word.length + 1 > max) break;
    result += `${result ? " " : ""}${word}`;
  }
  result = result.replace(/[,;:]$/, "").replace(/\s+(a|an|the|of|to|and|or|for|with|in|on)$/i, "");
  return result.charAt(0).toUpperCase() + result.slice(1);
}

/** A first scene from the script alone, for when Claude isn't connected. The author changes it from there. */
export function sceneFromScript(script: string, host: keyof typeof PEOPLE): SimpleScene {
  const sentences = sentencesOf(script);
  const rest = sentences.length > 2 ? sentences.slice(1) : sentences;
  const step = Math.max(1, rest.length / 4);
  const chosen = Array.from(
    { length: Math.min(4, rest.length) },
    (_, i) => rest[Math.floor(i * step)],
  );
  return {
    look: "presenter",
    who: host,
    points: chosen.map((sentence) => ({
      title: short(sentence, 44),
      thing: thingFor(sentence),
      cue: sentence.split(/\s+/).slice(0, 5).join(" ").slice(0, 80),
    })),
  };
}

/** An empty scene for a look. It keeps the points and people of the one before. */
export function changeLook(scene: SimpleScene, look: Look, host: keyof typeof PEOPLE): SimpleScene {
  const points = "points" in scene ? scene.points : [];
  const who = "who" in scene ? scene.who : host;
  switch (look) {
    case "opening":
      return { look, thing: points[0]?.thing ?? "shield", text: points[0]?.title ?? "" };
    case "story":
      return {
        look,
        place: "office",
        people: [{ who: who === "ava" ? "lena" : who, mood: "happy", pose: "open" }],
        points: points.slice(0, ROOM.story),
      };
    case "compare": {
      const half = Math.ceil(points.length / 2);
      const side = (right: boolean, from: Point[]): Side => ({
        right,
        title: right ? "Do this" : "Not this",
        place: "office",
        who: right ? "amina" : "ben",
        mood: right ? "happy" : "worried",
        pose: right ? "open" : "think",
        lines: from.slice(0, 3).map((p) => p.title),
      });
      return {
        look,
        left: side(false, points.slice(0, half)),
        right: side(true, points.slice(half)),
      };
    }
    default:
      return { look, who, points: points.slice(0, ROOM[look]) };
  }
}
