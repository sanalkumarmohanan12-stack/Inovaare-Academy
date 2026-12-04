// The cartoons. `src/` has the panels, and stays as it is when only a cartoon changes.
import "@fontsource-variable/source-sans-3";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, Composition, Sequence, continueRender, delayRender, registerRoot, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CARD, INK, MUTED, PAGE, Video, appear, useRise } from "../src/kit";
import type { VideoProps as PanelVideo } from "../src/scene";
import * as P from "../src/scenes";
import type { VideoProps } from "./scene";
import * as C from "./scenes";

const FPS = 30;

function Picture({ scene }: VideoProps) {
  switch (scene.type) {
    case "opening": return <C.Opening scene={scene} />;
    case "story": return <C.Story scene={scene} />;
    case "host": return <C.Host scene={scene} />;
    case "orbit": return <C.Orbit scene={scene} />;
    case "split": return <C.Split scene={scene} />;
    case "road": return <C.Road scene={scene} />;
    case "tiles": return <P.Tiles scene={scene} />;
    case "layers": return <P.Layers scene={scene} />;
    default: throw new Error(`A cartoon can't show "${scene.type}"`);
  }
}

function Title({ scene }: VideoProps) {
  const progress = useRise()(0);
  return (
    <div style={{ ...appear(progress, 16), position: "absolute", left: 90, right: 90, top: 50, display: "flex", alignItems: "center", gap: 26 }}>
      <div style={{ fontSize: 66, fontWeight: 780, lineHeight: 1.1, letterSpacing: "-0.01em" }}>{scene.title}</div>
      {scene.tag && <div style={{ borderRadius: 99, padding: "8px 22px", background: CARD, color: MUTED, fontSize: 30, fontWeight: 600 }}>{scene.tag}</div>}
    </div>
  );
}

/** The build stops at these messages: words that are too big for their box. */
function checkFit(page: HTMLElement, title: string) {
  for (const box of Array.from(page.querySelectorAll<HTMLElement>("[data-fit]"))) {
    const inner = Array.from(box.children).filter((c): c is HTMLElement => c instanceof HTMLElement && getComputedStyle(c).position !== "absolute");
    const top = Math.min(...inner.map((c) => c.offsetTop));
    const bottom = Math.max(...inner.map((c) => c.offsetTop + c.offsetHeight));
    const wide = inner.some((c) => c.scrollWidth > c.clientWidth + 2 || c.offsetLeft + c.offsetWidth > box.clientWidth + 12);
    if (top < 0 || bottom > box.clientHeight + 10 || wide) {
      console.error(`DOESN'T FIT: "${title}", ${box.dataset.fit}: ${top} to ${bottom} of ${box.clientHeight}${wide ? ", too wide" : ""}`);
    }
  }
}

function Cartoon(props: VideoProps) {
  const [handle] = useState(() => delayRender("font"));
  useEffect(() => {
    document.fonts.load("600 40px 'Source Sans 3 Variable'").then(() => continueRender(handle));
  }, [handle]);
  const last = useCurrentFrame() === useVideoConfig().durationInFrames - 1;
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!last) return;
    const fit = delayRender("Does it fit?");
    const measure = () => {
      // The page has no size until Remotion shows it.
      if (!page.current!.clientHeight) return void requestAnimationFrame(measure);
      checkFit(page.current!, props.scene.title);
      continueRender(fit);
    };
    document.fonts.load("600 40px 'Source Sans 3 Variable'").then(measure);
  }, [last, props.scene.title]);
  return (
    <Video value={props as PanelVideo}>
      <AbsoluteFill ref={page} style={{ background: PAGE, color: INK, fontFamily: "'Source Sans 3 Variable'" }}>
        {props.scene.type !== "opening" && !props.bare && <Title {...props} />}
        <Picture {...props} />
        {props.audio.map(({ file, start }) => (
          <Sequence key={file} from={Math.round((start / 1000) * FPS)}>
            <Audio src={staticFile(file)} />
          </Sequence>
        ))}
      </AbsoluteFill>
    </Video>
  );
}

registerRoot(() => (
  <Composition
    id="scene"
    component={Cartoon}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ scene: { type: "tiles", title: "", columns: 1, items: [] }, words: [], audio: [], pause: null, length: 1000 } as VideoProps}
    // The picture for a question is only the place, without the title and the edges.
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.length / 1000) * FPS), ...(props.bare && { width: 1740, height: 850 }) })}
  />
));
