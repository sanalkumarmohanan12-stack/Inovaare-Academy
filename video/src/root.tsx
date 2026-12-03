import "@fontsource-variable/source-sans-3";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, Composition, Sequence, continueRender, delayRender, registerRoot, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Graph } from "./graph";
import { CARD, INK, MUTED, PAGE, Video, appear, useRise } from "./kit";
import type { VideoProps } from "./scene";
import * as S from "./scenes";

const FPS = 30;

function Picture({ scene }: VideoProps) {
  switch (scene.type) {
    case "cover": return <S.Cover scene={scene} />;
    case "graph": return <Graph scene={scene} />;
    case "tiles": return <S.Tiles scene={scene} />;
    case "compare": return <S.Compare scene={scene} />;
    case "layers": return <S.Layers scene={scene} />;
    case "lanes": return <S.Lanes scene={scene} />;
    case "matrix": return <S.Matrix scene={scene} />;
    case "funnel": return <S.Funnel scene={scene} />;
    case "score": return <S.Score scene={scene} />;
    case "gauge": return <S.Gauge scene={scene} />;
    case "dashboard": return <S.Dashboard scene={scene} />;
    case "table": return <S.Table scene={scene} />;
    case "example": return <S.Example scene={scene} />;
    case "question": return <S.Question scene={scene} />;
    case "match": return <S.Match scene={scene} />;
  }
}

function Title({ scene }: VideoProps) {
  const progress = useRise()(0);
  return (
    <div style={{ ...appear(progress, 16), position: "absolute", left: 90, right: 90, top: 56, display: "flex", alignItems: "center", gap: 26 }}>
      <div style={{ fontSize: 60, fontWeight: 750, lineHeight: 1.1 }}>{scene.title}</div>
      {scene.tag && (
        <div style={{ borderRadius: 99, padding: "8px 22px", background: CARD, color: MUTED, fontSize: 27, fontWeight: 600 }}>
          {scene.tag}
        </div>
      )}
    </div>
  );
}

/** The build stops at these messages: words that are too big for their box, or a scene for the picture. */
function checkFit(page: HTMLElement, title: string) {
  for (const box of Array.from(page.querySelectorAll<HTMLElement>("[data-fit]"))) {
    const name = box.dataset.fit;
    const inner = Array.from(box.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && getComputedStyle(c).position !== "absolute",
    );
    const space = name === "scene" ? 0 : 8;
    const top = Math.min(...inner.map((c) => c.offsetTop));
    const bottom = Math.max(...inner.map((c) => c.offsetTop + c.offsetHeight));
    const wide = inner.some(
      (c) => (name !== "scene" && c.scrollWidth > c.clientWidth + 2) || c.offsetLeft + c.offsetWidth > box.clientWidth + 2,
    );
    if (top < space || bottom > box.clientHeight - space || wide) {
      console.error(`DOESN'T FIT: "${title}", ${name}: ${top} to ${bottom} of ${box.clientHeight}${wide ? ", too wide" : ""}`);
    }
  }
}

function SceneVideo(props: VideoProps) {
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
    <Video value={props}>
      <AbsoluteFill ref={page} style={{ background: PAGE, color: INK, fontFamily: "'Source Sans 3 Variable'" }}>
        {props.scene.type !== "cover" && <Title {...props} />}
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
    component={SceneVideo}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ scene: { type: "tiles", title: "", columns: 1, items: [] }, words: [], audio: [], pause: null, length: 1000 } as VideoProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.length / 1000) * FPS) })}
  />
));
