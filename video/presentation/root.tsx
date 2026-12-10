// The clips for the leadership presentation. Render them with: npx tsx presentation/render.ts
import "@fontsource-variable/source-sans-3";
import { Composition, registerRoot } from "remotion";
import { Climb, Hello, HighFive, Intro, Shapes } from "./scenes";
import { PITCH_FRAMES, Pitch } from "./pitch";
import { SCENES } from "./story-list";

export const CLIPS = [
  { id: "intro", component: Intro, seconds: 8 },
  { id: "hello", component: Hello, seconds: 12 },
  { id: "shapes", component: Shapes, seconds: 10 },
  { id: "high-five", component: HighFive, seconds: 9 },
  { id: "climb", component: Climb, seconds: 16 },
];

const Root: React.FC = () => (
  <>
    {CLIPS.map((c) => (
      <Composition key={c.id} id={c.id} component={c.component} durationInFrames={c.seconds * 30} fps={30} width={1920} height={1080} />
    ))}
    <Composition id="pitch" component={Pitch} durationInFrames={PITCH_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ captions: true }} />
    {Object.entries(SCENES).map(([id, s]) => (
      <Composition key={id} id={`story-${id}`} component={s.component} durationInFrames={s.frames} fps={30} width={1920} height={1080} />
    ))}
  </>
);
registerRoot(Root);
