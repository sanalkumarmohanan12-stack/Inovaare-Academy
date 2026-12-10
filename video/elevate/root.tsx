import "@fontsource-variable/source-sans-3";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, Composition, Sequence, continueRender, delayRender, registerRoot, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Atmosphere, INK, MUTED, TONES, Video, ease, useRise, useTime } from "./kit";
import * as K from "./kinds";
import { HEIGHT, WIDTH, type VideoProps } from "./scene";

const FPS = 30;

function Picture({ scene }: VideoProps) {
  switch (scene.type) {
    case "orbit": return <K.Orbit scene={scene} />;
    case "stage": return <K.Stage scene={scene} />;
    case "compare": return <K.Compare scene={scene} />;
    case "journey": return <K.Journey scene={scene} />;
    case "chain": return <K.Chain scene={scene} />;
    case "stack": return <K.Stack scene={scene} />;
    case "stairs": return <K.Stairs scene={scene} />;
    case "split": return <K.Split scene={scene} />;
    case "venn": return <K.Venn scene={scene} />;
    case "bars": return <K.Bars scene={scene} />;
    case "grid100": return <K.Grid100 scene={scene} />;
    case "sample": return <K.Sample scene={scene} />;
    case "formula": return <K.Formula scene={scene} />;
    case "heat": return <K.Heat scene={scene} />;
    case "trend": return <K.Trend scene={scene} />;
    case "table": return <K.Table scene={scene} />;
    case "tree": return <K.Tree scene={scene} />;
    case "timeline": return <K.Timeline scene={scene} />;
    case "decision": return <K.Decision scene={scene} />;
    case "cards": return <K.Cards scene={scene} />;
    case "profile": return <K.Profile scene={scene} />;
    case "quad": return <K.Quad scene={scene} />;
    case "lanes": return <K.Lanes scene={scene} />;
  }
}

/** The kicker, then the title word by word, and a pill such as "Fictional". */
function Header({ scene }: VideoProps) {
  const time = useTime();
  const rise = useRise();
  const words = scene.title.split(" ");
  const line = ease(time, 0, 900);
  return (
    <div style={{ position: "absolute", left: 120, top: 52, right: 120 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, opacity: line }}>
        <div style={{ width: 70 * line, height: 4, borderRadius: 2, background: TONES.teal.main }} />
        <div style={{ color: TONES.teal.main, fontSize: 27, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase" }}>
          {scene.kicker}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: 18, fontSize: 68, fontWeight: 760, lineHeight: 1.08, letterSpacing: "-0.01em" }}>
          {words.map((word, i) => {
            const p = rise(120 + i * 70, 140);
            return (
              <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: 6 }}>
                <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 90}%)`, opacity: Math.min(1, p * 2) }}>{word}</span>
              </span>
            );
          })}
        </div>
        {scene.tag && (
          <div
            style={{
              opacity: ease(time, 600, 500),
              flex: "none",
              borderRadius: 99,
              padding: "8px 24px",
              border: `2px solid ${TONES.amber.main}`,
              color: TONES.amber.main,
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {scene.tag}
          </div>
        )}
      </div>
    </div>
  );
}

/** The build stops at these messages: words that are too big for their box. */
function checkFit(page: HTMLElement, title: string) {
  for (const box of Array.from(page.querySelectorAll<HTMLElement>("[data-fit]"))) {
    if (box.scrollHeight > box.clientHeight + 3 || box.scrollWidth > box.clientWidth + 3) {
      console.error(`DOESN'T FIT: "${title}", ${box.dataset.fit}: ${box.scrollWidth}×${box.scrollHeight} in ${box.clientWidth}×${box.clientHeight}`);
    }
  }
  const out = Array.from(page.querySelectorAll<HTMLElement>("[data-fit]")).filter((box) => {
    const r = box.getBoundingClientRect();
    const scale = page.getBoundingClientRect().width / WIDTH;
    return r.right / scale > WIDTH - 40 || r.bottom / scale > HEIGHT - 20 || r.left / scale < 40;
  });
  for (const box of out) console.error(`DOESN'T FIT: "${title}", ${box.dataset.fit} is outside the picture: ${box.textContent?.slice(0, 40)}`);
}

function SceneVideo(props: VideoProps) {
  const [handle] = useState(() => delayRender("font"));
  useEffect(() => {
    document.fonts.load("700 40px 'Source Sans 3 Variable'").then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const last = frame === durationInFrames - 1;
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!last) return;
    const fit = delayRender("Does it fit?");
    const measure = () => {
      if (!page.current!.clientHeight) return void requestAnimationFrame(measure);
      checkFit(page.current!, props.scene.title);
      continueRender(fit);
    };
    document.fonts.load("700 40px 'Source Sans 3 Variable'").then(measure);
  }, [last, props.scene.title]);
  const time = (frame / FPS) * 1000;
  // The camera moves in at the start, then drifts very slowly.
  const push = 1.05 - 0.05 * ease(time, 0, 1600);
  const drift = Math.sin(time / 4200) * 8;
  return (
    <Video value={props}>
      <AbsoluteFill ref={page} style={{ color: INK, fontFamily: "'Source Sans 3 Variable'" }}>
        <Atmosphere />
        <AbsoluteFill style={{ transform: `scale(${push}) translateX(${drift}px)`, transformOrigin: "50% 55%" }}>
          {!props.bare && <Header {...props} />}
          <Picture {...props} />
        </AbsoluteFill>
        {props.scene.source && (
          <div style={{ position: "absolute", right: 120, bottom: 34, color: MUTED, fontSize: 24, opacity: ease(time, 900, 600) }}>
            Source: {props.scene.source}
          </div>
        )}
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
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ scene: { type: "cards", title: "", kicker: "", cards: [] }, words: [], audio: [], pause: null, length: 1000 } as VideoProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.length / 1000) * FPS) })}
  />
));
