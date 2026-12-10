// Renders the presentation's clips into ../presentation-media, next to presentation.html.
//   npx tsx presentation/render.ts                      every clip
//   npx tsx presentation/render.ts --only=intro,hello   some clips
//   npx tsx presentation/render.ts --posters            only the still picture of each clip, for printing
//   npx tsx presentation/render.ts --stills=DIR --at=0,90,180   pictures of frames instead, to look at first
//   npx tsx presentation/render.ts --only=pitch          the whole pitch as one film (pitch.tsx), into pitch.mp4
//   npx tsx presentation/render.ts --only=pitch --stills=DIR --beats   one picture of every beat of the pitch
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";

const HERE = import.meta.dirname;
const OUT = path.resolve(HERE, "../../presentation-media");
const IDS = ["intro", "hello", "shapes", "high-five", "climb"];
/** The frame each clip shows when it isn't playing, and in print. */
const POSTER: Record<string, number> = { intro: 170, hello: 300, shapes: 220, "high-five": 150, climb: 450, pitch: 150 };
const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = option("only")?.split(",") ?? IDS;
const stills = option("stills");
let at = (option("at") ?? "0,60,120").split(",").map(Number);
if (args.includes("--beats")) {
  const { SCHEDULE } = await import("./pitch-script");
  at = SCHEDULE.flatMap((p) => p.beats.map((b) => p.start + b.start + Math.round(b.frames * 0.75)));
}
// WebGL in the headless browser.
const chromiumOptions = { gl: "angle" as const };

const serveUrl = await bundle({ entryPoint: path.join(HERE, "root.tsx") });
mkdirSync(stills ?? OUT, { recursive: true });
for (const id of only) {
  const composition = await selectComposition({ serveUrl, id, chromiumOptions });
  if (stills) {
    for (const frame of at.filter((n) => n < composition.durationInFrames)) {
      await renderStill({ composition, serveUrl, frame, output: path.join(stills, `${id}-${String(frame).padStart(5, "0")}.png`), chromiumOptions });
    }
    console.log(`${id}: stills`);
    continue;
  }
  await renderStill({ composition, serveUrl, frame: POSTER[id], output: path.join(OUT, `${id}.jpg`), imageFormat: "jpeg", jpegQuality: 85, chromiumOptions });
  if (args.includes("--posters")) continue;
  const output = path.join(OUT, `${id}.mp4`);
  await renderMedia({ composition, serveUrl, codec: "h264", crf: 18, outputLocation: output, chromiumOptions, concurrency: 4 });
  console.log(`${id}: ${output}`);
}
