// The words and timing of "The Second Peak", the pitch film (pitch.tsx draws it). Edit Sanal's lines here.
// Each beat is one or two sentences of the voiceover. Until it is recorded, a beat lasts as long as its words take
// at Sanal's pace; once the audio exists, give each beat its real length in `secs`.

export const FPS = 30;
/** Sanal's pace, in words a second, and the pause after each beat. */
const PACE = 2.45;
const GAP = 0.55;

export type Align = "left" | "right" | "bottom-right" | "bottom" | "top-left" | "center";
export type SceneKey = "logo" | "range" | "climb" | "hello" | "pair" | "shapes" | "high-five" | "intro" | "blank";
export type OverlayKey = "names" | "shelf" | "proof" | "why-me" | "ask" | "wordmark";
export type Beat = {
  /** What Sanal says. */
  say: string;
  /** The big words on screen; **bold** is coloured, \n breaks a line. */
  head?: string;
  /** The scene's frame at the start of the beat (scenes that follow the story). */
  at?: number;
  /** The beat's length in seconds, when it must be longer than its words, e.g. while the twins talk. */
  secs?: number;
};
export type Part = {
  id: string;
  scene: SceneKey;
  /** "follow": the scene's frames are spread over the beats (from `at` to `to`). "play": it plays at normal speed and holds. */
  mode: "follow" | "play";
  from?: number;
  to?: number;
  align?: Align;
  overlay?: OverlayKey;
  beats: Beat[];
};


export const PARTS: Part[] = [
  {
    id: "open", scene: "logo", mode: "follow", from: 0, to: 186, align: "left", beats: [
      { at: 0, say: "Today, I'm not presenting a project. I'm selling one.", head: "I'm not presenting a project.\nI'm **selling** one." },
      { at: 60, say: "And you, our leadership team, are my customer.", head: "And you are\nmy **customer**." },
      { at: 120, say: "So let me start with something you already own. Our logo.", head: "Something you\nalready **own**." },
    ],
  },
  {
    id: "names", scene: "logo", mode: "follow", from: 186, to: 189, align: "bottom", overlay: "names", beats: [
      { say: "Two peaks. We see them every day. So let's give them names.", head: "Two peaks.\nLet's **name** them." },
      { say: "The first is Adam, after Mount Adams in Washington State." },
      { say: "The second, and higher, is Acon, after Aconcagua in the Andes, the tallest mountain in the Americas." },
      { say: "Adam stands for getting it right. Acon, the higher peak, stands for proving it." },
      { say: "Because that is what our customers buy from Inovaare. They come to run compliance the right way, and to show a regulator the evidence. Right, and proven. That's what we sell.", head: "Right, and proven.\n**That's what we sell.**" },
    ],
  },
  {
    id: "wake", scene: "logo", mode: "follow", from: 190, to: 299, align: "left", beats: [
      { at: 190, say: "But look closer. Every climb is easier with a guide.", head: "Every climb\nneeds a **guide**." },
      { at: 250, say: "And these two peaks are waking up.", head: "Two peaks.\n**Two guides.**" },
    ],
  },
  {
    id: "hello", scene: "hello", mode: "play", align: "bottom", beats: [
      { say: "Meet the Summit Twins.", head: "Meet the **Summit Twins**", secs: 12.5 },
    ],
  },
  {
    id: "problem", scene: "range", mode: "follow", from: 0, to: 330, align: "right", beats: [
      { at: 20, say: "Now, the problem. Software doesn't climb mountains. People do.", head: "Software doesn't climb.\n**People** do." },
      { at: 90, say: "Our employees learn our products by shadowing the few people who know them. It takes months.", head: "**Employees** learn\nby shadowing." },
      { at: 150, say: "Our customers are taught on calls, one user at a time, for every product, at every client.", head: "**Customers** are taught\none call at a time." },
      { at: 210, say: "And our prospects are asked to value a product before they understand the business it serves.", head: "**Prospects** wait\nfor a sales call." },
      { at: 300, say: "Without a path, everyone climbs alone. And nobody can show who has learned what.", head: "Without a path,\neveryone climbs **alone**." },
    ],
  },
  {
    id: "path", scene: "range", mode: "follow", from: 300, to: 420, align: "bottom-right", beats: [
      { at: 300, say: "So I built the path. It's called Elevate.", head: "So I built the path.\nIt's called **Elevate**." },
      { at: 385, say: "Learn. Practise. Check. Certify. One path, for everyone.", head: "Learn · Practise · Check\n**Certify**" },
    ],
  },
  {
    id: "products", scene: "blank", mode: "play", align: "top-left", overlay: "shelf", beats: [
      { say: "And it isn't for one product. Elevate is the home for every Inovaare product.", head: "Every Inovaare product.\n**One home.**" },
      { say: "Delegation Oversight. External and Internal Audit. Risk Management. Policy and Procedures. The Regulatory Library. The Universe Management System. KPI Monitoring. And every product we launch next." },
      { say: "Our own people take their Compliance training there too: HIPAA, fraud, waste and abuse, and information security.", head: "And **Compliance**\nfor our own people." },
    ],
  },
  {
    id: "climb", scene: "climb", mode: "follow", from: 0, to: 479, align: "bottom-right", beats: [
      { at: 10, say: "Every training follows the twins.", head: "Every training\nfollows **the twins**." },
      { at: 30, say: "Adi guides you up Adam, the first peak: understand the business. Why does this product exist, and which rules does it serve?", head: "**Adi** · peak one\nthe business" },
      { at: 270, say: "At the knowledge check, Adi hands over.", head: "The **handover**" },
      { at: 300, say: "And Aco takes you up Acon, the higher peak: master the product, hands on, and earn a certificate that proves it.", head: "**Aco** · peak two\nthe product, and the proof" },
    ],
  },
  {
    id: "proof", scene: "blank", mode: "play", align: "left", overlay: "proof", beats: [
      { say: "And this isn't a slide. It's built.", head: "Not a slide.\n**Built.**" },
      { say: "The first course, Understand Delegation Oversight: fourteen modules and about two and a half hours of animated lessons, before anyone even opens the product.", head: "Understand\n**Delegation Oversight**" },
      { say: "A HIPAA course for our own people. And an Admin Studio, so our experts can build the next course themselves, without a vendor.", head: "Ready for\n**the next course**" },
    ],
  },
  {
    id: "returns", scene: "range", mode: "follow", from: 420, to: 559, align: "bottom-right", beats: [
      { at: 425, say: "So, what do you get? Customers who reach value faster, with fewer repeat calls and smoother go-lives.", head: "**Customers**\nreach value faster." },
      { at: 490, say: "Employees who become experts sooner, certified and ready for any audit.", head: "**Employees**\nbecome experts sooner." },
      { at: 530, say: "And prospects who arrive already understanding, and tell us: let's talk.", head: "**Prospects**\nsay: let's talk." },
    ],
  },
  {
    id: "shapes", scene: "shapes", mode: "follow", from: 0, to: 299, align: "left", beats: [
      { at: 0, say: "And the twins even speak without words.", head: "They speak\n**without words**." },
      { at: 40, say: "Adi becomes an arrow: here's your next step.", head: "**Adi**\nyour next step" },
      { at: 150, say: "Aco becomes a tick: you passed.", head: "**Aco**\nyou passed!" },
    ],
  },
  {
    id: "me", scene: "pair", mode: "play", align: "top-left", overlay: "why-me", beats: [
      { say: "So, why me? Because I've made this climb.", head: "Why me?\nI've **made this climb**." },
      { say: "I've worked delegation oversight alongside our customers. I wrote this course, and I teach it in my own voice. And I built Elevate, end to end." },
      { say: "You're not buying from a vendor. You're backing someone inside the company who has already delivered the first version.", head: "Not a vendor.\n**One of us.**" },
    ],
  },
  {
    id: "ask", scene: "pair", mode: "play", align: "top-left", overlay: "ask", beats: [
      { say: "So here's my ask. Four decisions.", head: "My ask:\n**four decisions**." },
      { say: "A pilot, with our new hires and one friendly customer." },
      { say: "Measures we agree on up front: time to productivity, repeat training calls, sales cycle, and certificates earned." },
      { say: "An owner: let me lead Elevate, with time to build the next products." },
      { say: "And a home: our company Azure, once the pilot proves itself." },
    ],
  },
  {
    id: "five", scene: "high-five", mode: "play", align: "left", beats: [
      { say: "Two peaks. Two guides. One path.", head: "Two peaks. Two guides.\n**One path.**", secs: 6 },
    ],
  },
  {
    id: "close", scene: "intro", mode: "play", align: "bottom", overlay: "wordmark", beats: [
      { say: "Let's climb it together. Now, let me show you.", head: "Let's **climb it together**.", secs: 7.5 },
    ],
  },
];

// ——— Timing ———

const words = (s: string) => s.trim().split(/\s+/).length;
const beatFrames = (b: Beat) => Math.round((b.secs ?? Math.max(2.4, words(b.say) / PACE + GAP)) * FPS);
/** Every part's start, and every beat's start within its part, in frames. */
export const SCHEDULE = (() => {
  let start = 0;
  return PARTS.map((p) => {
    let local = 0;
    const beats = p.beats.map((b) => {
      const s = local;
      local += beatFrames(b);
      return { start: s, frames: beatFrames(b) };
    });
    const part = { start, frames: local, beats };
    start += local;
    return part;
  });
})();
export const PITCH_FRAMES = SCHEDULE.reduce((n, p) => n + p.frames, 0);

/** The scene's own frame at a moment of a part: spread over the beats, or played at normal speed and held at its end. */
export const sceneFrame = (p: Part, s: (typeof SCHEDULE)[number], local: number) => {
  if (p.mode === "play") return local;
  const from = p.from ?? 0, to = p.to ?? from;
  const keys: [number, number][] = p.beats.map((b, i) => [s.beats[i].start, b.at ?? from + ((to - from) * i) / p.beats.length]);
  keys.push([s.frames, to]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, f0] = keys[i], [t1, f1] = keys[i + 1];
    if (local <= t1) return f0 + ((f1 - f0) * (local - t0)) / Math.max(1, t1 - t0);
  }
  return to;
};

