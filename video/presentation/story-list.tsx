// Every scene the scrolling story (presentation.html) can show behind its words, and how many frames each has.
// presentation.html names them in its story text; root.tsx registers them too, to preview in Remotion Studio.
import { Climb, Hello, HighFive, Intro, Shapes } from "./scenes";
import { Beyond, Logo, Pair, Range } from "./story-scenes";

const QuietClimb: React.FC = () => <Climb caption={false} />;

export const SCENES = {
  logo: { component: Logo, frames: 300 },
  range: { component: Range, frames: 560 },
  hello: { component: Hello, frames: 360 },
  pair: { component: Pair, frames: 180 },
  climb: { component: QuietClimb, frames: 480 },
  shapes: { component: Shapes, frames: 300 },
  "high-five": { component: HighFive, frames: 270 },
  beyond: { component: Beyond, frames: 240 },
  intro: { component: Intro, frames: 240 },
} satisfies Record<string, { component: React.FC; frames: number }>;
export type SceneId = keyof typeof SCENES;
