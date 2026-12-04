// Turns a lesson plan (scenes.ts) into videos and puts them in course.json. See README.md.
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import type { Lesson, Part, Step, VideoProps } from "./cartoon/scene";
import { cuesOf, spokenAt, type Word } from "./src/scene";

const HERE = import.meta.dirname;
const PYTHON = process.env.PYTHON || path.join(HERE, "../storage/voice/bin/python");
/**
 * A free Microsoft voice, "heygen" for lines that scripts/heygen-voice.py has cut, or "elevenlabs" for the
 * voice in .env, which uses credits.
 */
const VOICE = process.env.VOICE === "elevenlabs" ? elevenLabs() : process.env.VOICE || "en-US-AvaNeural";
/** How long a learner gets to think about a question, and how long the last picture stays. */
const THINK = 4500;
const REST = 900;
/** How much one picture may differ from the one before, on average, from 0 to 255. */
const MAX_JUMP = 8;

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const folder = path.resolve(args.find((a) => !a.startsWith("--")) ?? "");
const only = option("only")?.split(",");
const stills = option("stills");

type Plan = Part & { parts?: Part[]; style?: "cartoon" };
const plan: Plan = await import(pathToFileURL(path.join(folder, "scenes.ts")).href);
const planned = plan.parts ?? [{ module: plan.module, lessons: plan.lessons }];
const lessons = planned.flatMap((p) => p.lessons);
const sound = path.join(HERE, "cache");
const media = path.join(folder, "media");
mkdirSync(sound, { recursive: true });
mkdirSync(media, { recursive: true });

const sha = (text: string) => createHash("sha1").update(text).digest("hex").slice(0, 12);

/** Spellings that make the voice say our words correctly, as in scripts/record-narration.py. */
const spoken = (text: string) =>
  VOICE === "heygen" ? text : text
    .replaceAll("Inovaare", "Innov air")
    .replace(/\bCAPs\b/g, "caps")
    .replace(/\bCAP\b/g, "cap")
    .replace(/\bLEIE\b/g, "L.E.I.E.")
    .replace(/\bPHI\b/g, "P.H.I.")
    .replaceAll(" – ", ", ");

const texts = (step: Step) => [step.say, ...(step.quiz ? [step.quiz.because] : [])].map(spoken);
const parts = (step: Step) => step.quiz ? texts(step) : step.say.split("|").map((text) => spoken(text.trim()));
const fileOf = (text: string) => path.join(sound, sha(`${VOICE}|${text}`));

function elevenLabs() {
  const run = spawnSync(PYTHON, [path.join(HERE, "speak.py"), "--name"], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout.trim();
}

const wanted = lessons.filter((l) => !only || only.includes(l.slug));
if (wanted.length === 0) throw new Error(`No lesson is called ${only}`);
const missing = wanted
  .flatMap((l) => l.steps.flatMap(parts).map((text, i, all) => ({ text, before: all[i - 1], after: all[i + 1] })))
  .filter(({ text }, i, all) => all.findIndex((l) => l.text === text) === i && !existsSync(`${fileOf(text)}.json`));
if (args.includes("--words")) {
  console.log(`${missing.length} lines to record, ${missing.reduce((n, l) => n + l.text.length, 0)} characters`);
  process.exit();
}
if (missing.length > 0 && VOICE === "heygen") {
  throw new Error(`Record these with HeyGen first (see README.md):\n\n${missing.map((l) => l.text).join("\n\n")}`);
}
if (missing.length > 0) {
  console.log(`Recording ${missing.length} lines`);
  const run = spawnSync(PYTHON, [path.join(HERE, "speak.py"), VOICE], {
    input: JSON.stringify(missing.map((line) => ({ ...line, file: fileOf(line.text) }))),
    stdio: ["pipe", "inherit", "inherit"],
  });
  if (run.status !== 0) throw new Error("The voice didn't work");
}

const wordsOf = (text: string): Word[] => JSON.parse(readFileSync(`${fileOf(text)}.json`, "utf8"));
const lengthOf = (text: string) => wordsOf(text).at(-1)!.end + 300;

function propsOf(step: Step): VideoProps {
  // The picture for a question doesn't move or speak.
  if (step.quiz) return { scene: step.scene!, words: [], audio: [], pause: null, length: 1000, bare: true };
  const asks = step.scene.type === "question" || step.scene.type === "match";
  if (parts(step).length !== (asks ? 2 : 1)) {
    throw new Error(`"${step.title}": a question has one "|", and other scenes have none`);
  }
  const words: Word[] = [];
  const audio: VideoProps["audio"] = [];
  let at = 300;
  let pause: VideoProps["pause"] = null;
  for (const [i, text] of parts(step).entries()) {
    if (i > 0) {
      pause = [at + 200, at + THINK];
      at += THINK;
    }
    const own = wordsOf(text);
    audio.push({ file: path.basename(`${fileOf(text)}.mp3`), start: at });
    words.push(...own.map((w) => ({ text: w.text, start: w.start + at, end: w.end + at })));
    at = words[words.length - 1].end;
  }
  for (const cue of cuesOf(step.scene)) {
    if (spokenAt(words, cue) === null) throw new Error(`"${step.title}": the voice doesn't say "${cue}"`);
  }
  return { scene: step.scene, words, audio, pause, length: at + REST };
}

const jobs = wanted.flatMap((lesson) =>
  lesson.steps.filter((s) => s.scene).map((step) => ({ lesson, step, props: propsOf(step) })),
);
const total = jobs.reduce((ms, j) => ms + (j.step.quiz ? 0 : j.props.length), 0);
const questions = wanted.flatMap((l) => l.steps).filter((s) => s.quiz).length;
console.log(
  `${wanted.length} lessons, ${jobs.filter((j) => !j.step.quiz).length} scenes, ${(total / 60000).toFixed(1)} minutes, ${questions} questions`,
);
if (args.includes("--check")) process.exit();

// A change in the way scenes are drawn makes new videos of all of them.
const files = (dir: string) => readdirSync(path.join(HERE, dir)).sort().map((f) => `${dir}/${f}`);
const drawn = plan.style === "cartoon" ? [...files("cartoon"), "src/kit.tsx", "src/scene.ts", "src/scenes.tsx"] : files("src");
const look = drawn.map((f) => readFileSync(path.join(HERE, f), "utf8")).join();
const entryPoint = path.join(HERE, plan.style === "cartoon" ? "cartoon/root.tsx" : "src/root.tsx");
const serveUrl = await bundle({ entryPoint, publicDir: sound });
// Not the Chrome people use: when it's busy, some of its screenshots are garbled, and the video flickers.
const browser = await openBrowser("chrome");
const tight = new Set<string>();
const onBrowserLog = ({ text }: { text: string }) => {
  if (text.includes("DOESN'T FIT")) tight.add(text);
};
const base = { onBrowserLog, serveUrl, puppeteerInstance: browser };

/** Everything here moves gently, so a picture that is very different from the one before is garbled. */
async function checkFrames(video: string) {
  const tools = path.join(HERE, `node_modules/@remotion/compositor-${process.platform}-${process.arch}`);
  const frames = mkdtempSync(path.join(tmpdir(), "frames-"));
  const run = spawnSync(
    path.join(tools, "ffmpeg"),
    ["-v", "error", "-i", video, "-vf", "scale=240:135", "-c:v", "png", path.join(frames, "%05d.png")],
    { cwd: tools, env: { ...process.env, DYLD_LIBRARY_PATH: tools, LD_LIBRARY_PATH: tools }, encoding: "utf8" },
  );
  if (run.status !== 0) throw new Error(`Can't check ${video}: ${run.stderr}`);
  let before: Buffer | null = null;
  let worst = 0;
  for (const file of readdirSync(frames).sort()) {
    const now = await sharp(path.join(frames, file)).greyscale().raw().toBuffer();
    if (before) worst = Math.max(worst, now.reduce((sum, v, i) => sum + Math.abs(v - before![i]), 0) / now.length);
    before = now;
  }
  rmSync(frames, { recursive: true });
  return worst;
}

if (stills) {
  mkdirSync(stills, { recursive: true });
  for (const [i, { lesson, step, props }] of jobs.entries()) {
    const composition = await selectComposition({ ...base, id: "scene", inputProps: props });
    for (const [k, share] of (step.quiz ? "1" : (option("at") ?? "0.5,0.97")).split(",").entries()) {
      await renderStill({
        ...base,
        composition,
        inputProps: props,
        frame: Math.floor((composition.durationInFrames - 1) * Number(share)),
        output: path.join(stills, `${String(i).padStart(2, "0")}-${lesson.slug}-${k}.png`),
        scale: 0.5,
      });
    }
  }
  console.log([...tight].join("\n") || "Everything fits");
} else {
  const made = new Map<Step, string>();
  const queue = [...jobs];
  // The tabs of one browser share a processor core, so several browsers are much faster.
  const worker = async (puppeteerInstance: typeof browser) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { step, props } = job;
      const name = `${sha(JSON.stringify(props) + look + "shell")}.${step.quiz ? "png" : "mp4"}`;
      const output = path.join(media, name);
      if (step.quiz && !existsSync(output)) {
        const own = { ...base, puppeteerInstance };
        const composition = await selectComposition({ ...own, id: "scene", inputProps: props });
        await renderStill({ ...own, composition, inputProps: props, frame: composition.durationInFrames - 1, output });
      } else if (!existsSync(output)) {
        const own = { ...base, puppeteerInstance };
        const composition = await selectComposition({ ...own, id: "scene", inputProps: props });
        const draft = `${output}.part.mp4`;
        await renderMedia({
          ...own,
          composition,
          inputProps: props,
          concurrency: 2,
          codec: "h264",
          crf: 21,
          audioBitrate: "96k",
          outputLocation: draft,
        });
        const jump = await checkFrames(draft);
        if (jump > MAX_JUMP) throw new Error(`"${step.title}" flickers (${jump.toFixed(1)}): ${draft}`);
        if (jump > 3) console.log(`  ${step.title}: ${jump.toFixed(1)}`);
        renameSync(draft, output);
      }
      made.set(step, name);
      console.log(`${made.size}/${jobs.length} ${step.title}`);
    }
  };
  const others = await Promise.all(
    Array.from({ length: Math.max(0, Math.floor(cpus().length / 2) - 1) }, () =>
      openBrowser("chrome"),
    ),
  );
  await Promise.all([browser, ...others].map(worker));
  await Promise.all(others.map((b) => b.close({ silent: true })));

  if (tight.size > 0) throw new Error([...tight].join("\n"));
  const file = path.join(folder, "course.json");
  const course = JSON.parse(readFileSync(file, "utf8"));
  /** The recording of a text, as a file of the course. */
  const record = (text: string) => {
    const name = `${path.basename(fileOf(text))}.mp3`;
    copyFileSync(`${fileOf(text)}.mp3`, path.join(media, name));
    return `media/${name}`;
  };
  const stepOf = (step: Step) => {
    const narration = step.say.replace(/\s*\|\s*/g, "\n");
    if (!step.quiz) {
      const audioMs = Math.round(jobs.find((j) => j.step === step)!.props.length);
      return { kind: "CARD", layout: "SCENE", title: step.title, narration, video: `media/${made.get(step)}`, audioMs };
    }
    const [question, because] = texts(step);
    return {
      kind: "QUIZ",
      title: step.title,
      narration,
      ...(step.scene && { image: `media/${made.get(step)}` }),
      audio: record(question),
      audioMs: Math.round(lengthOf(question)),
      quiz: { ...step.quiz, audio: record(because) },
    };
  };
  type Made = { slug: string; steps: { layout?: string; kind?: string }[] };
  type Target = { title: string; lessons: Made[] };
  for (const { module, lessons } of planned) {
    let target: Target = course.modules.find((m: Target) => m.title === module);
    if (!target) course.modules.push((target = { title: module, lessons: [] }));
    const before = new Map(target.lessons.map((l) => [l.slug, l]));
    // Lessons that aren't from the plan, like the opening with the instructor on video, stay in front.
    const own = target.lessons.filter((l) => l.steps.every((s) => s.layout !== "SCENE" && s.kind !== "QUIZ"));
    target.lessons = [
      ...own,
      ...lessons.flatMap((lesson) => {
        if (!wanted.includes(lesson)) return before.get(lesson.slug) ?? [];
        const { slug, title, summary, passMark, steps } = lesson;
        return { slug, title, summary, ...(passMark && { passMark }), steps: steps.map(stepOf) };
      }),
    ];
  }
  writeFileSync(file, JSON.stringify(course, null, 2) + "\n");
  console.log(`Updated ${file}`);
}
await browser.close({ silent: true });
rmSync(serveUrl, { recursive: true, force: true });
