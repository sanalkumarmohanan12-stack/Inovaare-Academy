// Every scene the scrolling story (presentation.html) can show behind its words, and how many frames each has.
// presentation.html names them in its story text; root.tsx registers them too, to preview in Remotion Studio.
import { Climb, Hello, HighFive, Intro, Shapes } from "./scenes";
import { Beyond, Logo, Pair, Range } from "./story-scenes";
import { AbsoluteFill, Freeze, useCurrentFrame } from "remotion";
import { Names, Proof, Shelf } from "./pitch";

/** A scene told in steps: step k starts at frame starts[k] and its animation plays from there. */
const stepped = (Step: React.FC<{ beat: number; t: number }>, starts: number[], Behind?: React.FC): React.FC => () => {
  const f = useCurrentFrame();
  let beat = 0;
  starts.forEach((s, k) => { if (f >= s) beat = k; });
  return (
    <AbsoluteFill>
      {Behind ? <Behind /> : null}
      <Step beat={beat} t={f - starts[beat]} />
    </AbsoluteFill>
  );
};
const FinishedLogo: React.FC = () => <Freeze frame={186}><Logo /></Freeze>;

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
  // The peaks get their names (Adam, Acon), then what they mean. Steps at 0, 60, 120, 180.
  names: { component: stepped(Names, [0, 60, 120, 180], FinishedLogo), frames: 240 },
  // Every Inovaare product hops onto one shelf, then Compliance. Steps at 0, 10, 190.
  shelf: { component: stepped(Shelf, [0, 10, 190]), frames: 320 },
  // What is already built, counting up. Steps at 0, 10, 110.
  proof: { component: stepped(Proof, [0, 10, 110]), frames: 180 },
} satisfies Record<string, { component: React.FC; frames: number }>;
export type SceneId = keyof typeof SCENES;
