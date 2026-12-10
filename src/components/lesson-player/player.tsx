"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { Marked, Score } from "@/lib/quiz";
import { startsTalking, whenTalking } from "@/lib/one-voice";
import { useLiveAvatar } from "../use-live-avatar";
import { saidBy, whereIs, type Step } from "./geometry";
import { icons } from "./icons";
import { LiveInstructor } from "./live-instructor";
import type { Instructor } from "./portrait";
import styles from "./player.module.css";
import { Question, type Outcome } from "./question";
import { Stage } from "./stage";
import { useMusic } from "./use-music";
import { useNarration } from "./use-narration";
import { cueTwins } from "../twins/twins-events";
import { plainOf } from "@/lib/rich-text";
import { Rich } from "../rich";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
/** Look at the whole screen for a moment before moving in on the target. */
const LOOK_MS = 1200;
/** Stay a little after the last word. */
const REST_MS = 700;
/** Long enough to see a click land. */
const PRESS_MS = 900;

type Props = {
  lessonId: string;
  role: string | null;
  steps: Step[];
  instructor: Instructor;
  live: "off" | "sandbox" | "live";
  /** Marks the lesson complete and opens the next page. */
  complete: () => Promise<void>;
  completed: boolean;
  /** Has the server mark an answer. `wrong` is how many wrong answers were given to it before. */
  answer: (sectionId: string, answer: number[], wrong: number) => Promise<Marked>;
  /** For a knowledge check: how many times a question can be answered before the right answer is shown. */
  tries?: number | null;
  /** For an assessment: the percentage that has to be correct. */
  passMark: number | null;
  /** The questions of an assessment that were answered on an earlier visit, and if that was correct. */
  answered: Record<string, boolean>;
  /** The next topic's title, unless this is the last one. */
  next: string | null;
};

/**
 * One lesson. In Watch, the instructor narrates every step. In Try it, the learner makes each click
 * themselves.
 */
export function LessonPlayer(props: Props) {
  const { lessonId, role, steps, instructor, live, complete, completed, next } = props;
  const { answer, passMark, answered, tries: allowed = null } = props;
  const { videoRef, ...avatar } = useLiveAvatar(lessonId);
  const onAir = avatar.status === "live";

  const [mode, setMode] = useState<"watch" | "try">("watch");
  const [index, setIndex] = useState(() =>
    Object.keys(answered).length > 0
      ? Math.max(
          0,
          steps.findIndex((s) => s.quiz && !(s.id in answered)),
        )
      : 0,
  );
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [canFillScreen, setCanFillScreen] = useState(false);
  /** The step that has been on screen long enough to move in on its target. */
  const [focused, setFocused] = useState<number | null>(null);
  /** The step that has been narrated, or whose target was clicked. */
  const [done, setDone] = useState<number | null>(null);
  /** Try it: wrong clicks and help on each step. A step without an entry hasn't been tried. */
  const [tries, setTries] = useState<Record<number, { misses: number; helped: boolean }>>({});

  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>(() =>
    Object.fromEntries(Object.entries(answered).map(([id, earlier]) => [id, { earlier }])),
  );
  /** Counts the times the learner has started again. */
  const [round, setRound] = useState(0);
  const [score, setScore] = useState<Score | null>(null);
  // A lesson watched to the end: the twins in the top logo dance. An assessment has its own moment.
  useEffect(() => {
    if (finished && passMark === null) cueTwins("done");
  }, [finished, passMark]);
  /** The certificate that the learner has just earned. */
  const [certificate, setCertificate] = useState<string | null>(null);
  /** In a knowledge check: the wrong answers to each question, and how many tries are left after the last one. */
  const [wrong, setWrong] = useState<Record<string, { count: number; left: number }>>({});
  const [marking, setMarking] = useState<"no" | "busy" | "failed">("no");

  const player = useRef<HTMLDivElement>(null);

  const step = steps[index];
  const last = index === steps.length - 1;
  const watching = mode === "watch";
  const clicks = steps.filter((s) => s.kind === "CLICK").length;
  const toClick = !watching && step.kind === "CLICK";
  const attempt = tries[index] ?? { misses: 0, helped: false };
  // Moving in again on a screen that is already there would only be dizzying.
  const sameScreen = index > 0 && steps[index - 1].screenshot?.src === step.screenshot?.src;
  const focus = toClick ? attempt.helped : sameScreen || focused === index;
  const outcome = outcomes[step.id] ?? null;
  const explanation = outcome && "marked" in outcome ? outcome.marked : null;
  const narrating =
    watching && playing && done !== index && !onAir && (!outcome || explanation !== null);
  /** After an answer, the instructor explains it. */
  const said = useMemo(
    () =>
      explanation
        ? {
            ...step,
            id: `${step.id} explained`,
            narration: explanation.because,
            audio: explanation.audio,
          }
        : step,
    [step, explanation],
  );

  const { mediaRef, mediaProps, part } = useNarration({
    step: said,
    playing: narrating,
    speed,
    muted,
    onEnd: () => setDone(index),
    onBlocked: () => setPlaying(false),
  });

  const { props: musicProps, ...music } = useMusic(watching && playing && !muted && !onAir);

  /** Bullets appear as they are mentioned, but only while someone is listening. */
  const heard = watching && !onAir && done !== index && (playing || part > 0) ? part : null;

  const caption =
    watching && !onAir && done !== index ? saidBy(step.narration, part) : step.narration;

  function open(to: number) {
    if (to < 0 || to >= steps.length) return;
    setIndex(to);
    setStarted(true);
    setFinished(false);
    setDone(null);
    setFocused(null);
    setMarking("no");
    if (onAir) avatar.speak(steps[to].narration);
  }

  const goOn = useEffectEvent(() => {
    if (!last) return open(index + 1);
    setPlaying(false);
    setFinished(true);
  });

  useEffect(() => {
    const timer = setTimeout(() => setFocused(index), LOOK_MS);
    return () => clearTimeout(timer);
  }, [index]);

  // After the narration, or the learner's own click, go to the next step.
  const moveOn = step.kind !== "QUIZ" && done === index && !finished && (playing || !watching);
  const pause = step.kind === "CLICK" ? PRESS_MS : REST_MS;
  useEffect(() => {
    if (!moveOn) return;
    const timer = setTimeout(goOn, pause);
    return () => clearTimeout(timer);
  }, [moveOn, pause, index]);

  // Next keeps pages it has left in memory. Don't start talking again when the learner comes back.
  useEffect(() => () => setPlaying(false), []);

  // NOVI is on this page too, and only one of them should talk.
  const talking = narrating || onAir;
  useEffect(() => {
    if (talking) startsTalking("lesson");
  }, [talking]);
  useEffect(() => whenTalking("novi", () => setPlaying(false)), []);

  useEffect(() => {
    const src = steps[index + 1]?.screenshot?.src;
    if (src) new Image().src = src;
  }, [steps, index]);

  function play() {
    // The twins in the top logo nod: let's go.
    if (!started) cueTwins("start");
    setStarted(true);
    if (onAir) return avatar.speak(step.narration);
    if (finished) open(0);
    setPlaying(finished || !playing);
  }

  /**
   * Back or forward 10 seconds in the step's recording. Back at the start of a step goes to the step before; forward
   * past the end lets the step finish, and the lesson moves on. A step that the browser's voice reads has no recording
   * to move in, so it goes to the step before or after.
   */
  function skip(seconds: number) {
    setStarted(true);
    const media = mediaRef.current;
    if (!media?.currentSrc || !Number.isFinite(media.duration))
      return open(index + Math.sign(seconds));
    const to = media.currentTime + seconds;
    if (to < 0 && media.currentTime < 2 && index > 0) return open(index - 1);
    media.currentTime = Math.min(Math.max(0, to), Math.max(0, media.duration - 0.05));
    // After the end, going back plays the rest of the step again.
    if (seconds < 0 && done === index) setDone(null);
  }

  /** A click on the video: its left third goes back, its middle plays or pauses, its right third goes forward. */
  const [flash, setFlash] = useState<{ zone: Zone; at: number } | null>(null);
  function tap(zone: Zone) {
    setFlash((last) => ({ zone, at: (last?.at ?? 0) + 1 }));
    if (zone === "back") skip(-SKIP_SECONDS);
    else if (zone === "forward") skip(SKIP_SECONDS);
    else play();
  }

  function change(to: "watch" | "try") {
    if (to === mode) return;
    setMode(to);
    setPlaying(false);
    setStarted(true);
    setDone(null);
    if (to === "try") {
      setTries({});
      open(0);
    } else if (finished) {
      open(0);
    }
  }

  function tried(hit: boolean) {
    if (done === index) return;
    if (hit) setDone(index);
    setTries({ ...tries, [index]: hit ? attempt : { ...attempt, misses: attempt.misses + 1 } });
  }

  async function mark(given: number[]) {
    setStarted(true);
    setMarking("busy");
    try {
      const before = wrong[step.id]?.count ?? 0;
      const marked = await answer(step.id, given, before);
      if (marked.left) {
        // Wrong, but the learner can try again. The right answer isn't known yet.
        setWrong({ ...wrong, [step.id]: { count: before + 1, left: marked.left } });
        cueTwins("oops");
        setMarking("no");
        return;
      }
      setOutcomes((all) => ({ ...all, [step.id]: { answer: given, marked } }));
      if (marked.score) setScore(marked.score);
      if (marked.certificate) setCertificate(marked.certificate);
      // The twins in the top logo react: the biggest joy for a certificate.
      cueTwins(
        marked.certificate
          ? "certificate"
          : marked.score
            ? marked.score.passed
              ? "passed"
              : "oops"
            : marked.correct
              ? "right"
              : "oops",
      );
      setDone(null);
      setMarking("no");
    } catch {
      setMarking("failed");
    }
  }

  function afterQuestion() {
    if (last) {
      setPlaying(false);
      return setFinished(true);
    }
    open(index + 1);
    setPlaying(watching);
  }

  /** Starts again. An assessment starts with its first question. */
  function again() {
    setTries({});
    setOutcomes({});
    setWrong({});
    setRound(round + 1);
    setScore(null);
    open(passMark ? steps.findIndex((s) => s.quiz) : 0);
    setPlaying(watching);
  }

  function fillScreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void player.current?.requestFullscreen();
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if ((event.target as HTMLElement).closest("input, textarea, select, [data-novi]")) return;
    const onButton = (event.target as HTMLElement).closest("button, a");
    if (event.key === "ArrowRight") open(index + 1);
    else if (event.key === "ArrowLeft") open(index - 1);
    else if (event.key === " " && !onButton && watching) play();
    else if (event.key === "j" && watching && !onAir) skip(-SKIP_SECONDS);
    else if (event.key === "l" && watching && !onAir) skip(SKIP_SECONDS);
    else if (event.key === "m") setMuted(!muted);
    else if (event.key === "f" && canFillScreen) fillScreen();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    // Phones can't always fill the screen. The server can't know, so find out here.
    const check = setTimeout(() => setCanFillScreen(document.fullscreenEnabled === true));
    return () => {
      window.removeEventListener("keydown", listener);
      clearTimeout(check);
    };
  }, []);

  const firstTime = steps.filter(
    (s, i) => s.kind === "CLICK" && tries[i]?.misses === 0 && !tries[i].helped,
  ).length;

  const questions = steps.filter((s) => s.quiz);
  const openQuestion = steps.findIndex((s) => s.quiz && !outcomes[s.id]);
  const correct = questions.filter((s) => {
    const o = outcomes[s.id];
    return o && ("marked" in o ? o.marked.correct : o.earlier);
  }).length;
  /** An assessment has to be passed first. */
  const locked = passMark !== null && !completed && !score?.passed;

  const completeLabel = completed
    ? next
      ? "Next topic"
      : "Finish"
    : next
      ? "Complete and continue"
      : "Complete and finish";

  return (
    <div className="mt-3">
      <div ref={player} className={styles.player}>
        <audio {...musicProps} />
        <Stage
          step={step}
          instructor={instructor}
          media={{ ref: mediaRef, ...mediaProps }}
          next={started ? steps[index + 1]?.video : null}
          cover={!started}
          role={role}
          speaking={narrating || (onAir && avatar.speaking)}
          heard={heard}
          focus={focus}
          pointer={watching && started && step.kind === "CLICK"}
          pressed={step.kind === "CLICK" && done === index}
          onTry={toClick && done !== index ? tried : undefined}
          question={
            step.quiz && (
              <Question
                key={`${step.id} ${round}`}
                step={step}
                instructor={instructor}
                speaking={narrating}
                outcome={outcome}
                left={wrong[step.id]?.left ?? null}
                practice={allowed !== null}
                busy={marking === "busy"}
                failed={marking === "failed"}
                onAnswer={mark}
                onContinue={afterQuestion}
              />
            )
          }
        >
          {!started && !step.quiz && watching && !onAir && (
            <button type="button" className={styles.start} onClick={play} aria-label="Play lesson">
              {/* A scene starts empty. */}
              {step.layout === "SCENE" && !step.poster && (
                <strong>
                  <Rich html={step.title} />
                </strong>
              )}
              {/* The thumbnail chosen on the admin page, when the video fills the frame. */}
              {step.poster && (step.layout === "SCENE" || step.bullets.length === 0) && (
                // A media file, which needs the learner's cookies: Next's image optimizer doesn't send them.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={step.poster} alt="" className={styles.poster} />
              )}
              <span>{icons.play}</span>
            </button>
          )}
          {started && watching && !onAir && !step.quiz && !finished && (
            <div className={styles.centre} data-paused={playing ? undefined : ""}>
              {ZONES.map((zone) => (
                <button
                  key={zone}
                  type="button"
                  className={styles.zone}
                  data-zone={zone}
                  onClick={() => tap(zone)}
                  aria-label={
                    zone === "back"
                      ? `Back ${SKIP_SECONDS} seconds`
                      : zone === "forward"
                        ? `Forward ${SKIP_SECONDS} seconds`
                        : playing
                          ? "Pause"
                          : "Play"
                  }
                  title={
                    zone === "back"
                      ? `Back ${SKIP_SECONDS} seconds (J)`
                      : zone === "forward"
                        ? `Forward ${SKIP_SECONDS} seconds (L)`
                        : undefined
                  }
                >
                  {/* Shown while paused, and for a moment after a click. A new key starts the moment again. */}
                  <span
                    key={flash?.zone === zone ? flash.at : zone}
                    data-flash={flash?.zone === zone ? "" : undefined}
                  >
                    {zone === "back"
                      ? icons.back10
                      : zone === "forward"
                        ? icons.forward10
                        : playing
                          ? icons.pause
                          : icons.play}
                  </span>
                </button>
              ))}
            </div>
          )}
          {finished && (
            <div className={styles.overlay}>
              {score?.passed && <Celebration />}
              <h2 className="text-2xl font-bold sm:text-3xl">
                {score
                  ? score.passed
                    ? "Congratulations, you passed!"
                    : "Not yet, but you're learning"
                  : passMark && openQuestion >= 0
                    ? "Some questions are still open"
                    : watching
                      ? "That's the end of this topic"
                      : "Practice complete"}
              </h2>
              {score ? (
                <p className="sm:text-lg">
                  You answered {score.correct} of {score.total} questions correctly.
                  {!score.passed &&
                    ` You need ${Math.ceil((score.total * passMark!) / 100)}. Look at the topics again, or try again now.`}
                </p>
              ) : (
                !passMark &&
                questions.length > 0 && (
                  <p className="sm:text-lg">
                    You answered {correct} of {questions.length}{" "}
                    {questions.length === 1 ? "question" : "questions"} correctly.
                  </p>
                )
              )}
              {!watching && clicks > 0 && (
                <p className="sm:text-lg">
                  You clicked the right place first time on {firstTime} of {clicks}{" "}
                  {clicks === 1 ? "step" : "steps"}.
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-3">
                {watching && clicks > 0 && (
                  <button type="button" className="btn-quiet" onClick={() => change("try")}>
                    Try it yourself
                  </button>
                )}
                {passMark && !score && openQuestion >= 0 ? (
                  <button
                    type="button"
                    className={locked ? "btn" : "btn-quiet"}
                    onClick={() => {
                      open(openQuestion);
                      setPlaying(watching);
                    }}
                  >
                    Go to the next question
                  </button>
                ) : (
                  <button type="button" className={locked ? "btn" : "btn-quiet"} onClick={again}>
                    {watching && !passMark ? "Watch again" : "Try again"}
                  </button>
                )}
                {certificate && (
                  <Link href={`/certificates/${certificate}`} className="btn">
                    See your certificate
                  </Link>
                )}
                {!locked && (
                  <form action={complete}>
                    <button className="btn">{completeLabel}</button>
                  </form>
                )}
              </div>
              {next && !locked && <p className="text-white/80">Next: {next}</p>}
            </div>
          )}
        </Stage>

        <div className="mt-2 flex gap-1" aria-hidden="true">
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              title={plainOf(s.title)}
              onClick={() => open(i)}
              className="group min-w-0 flex-1 cursor-pointer py-1.5"
            >
              <span className="block h-1.5 overflow-hidden rounded-full bg-line group-hover:bg-field">
                <span
                  className="block h-full origin-left rounded-full bg-brand"
                  style={{
                    transform: `scaleX(${
                      i < index || finished ? 1 : i > index ? 0 : done === i || !watching ? 1 : part
                    })`,
                    transition: i === index ? "transform 0.25s linear" : undefined,
                  }}
                />
              </span>
            </button>
          ))}
        </div>

        {/* NOVI is in the corner at the end of this row. */}
        <div className="mt-1 flex flex-wrap items-center gap-y-2 sm:gap-x-1 lg:pr-18 lg:in-[:fullscreen]:pr-0">
          <button
            type="button"
            className={control}
            onClick={() => open(index - 1)}
            disabled={index === 0}
            aria-label="Previous step"
          >
            {icons.previous}
          </button>
          {watching && (
            <button
              type="button"
              className="grid size-11 cursor-pointer place-items-center rounded-full bg-brand text-white hover:bg-brand-strong"
              onClick={play}
              aria-label={onAir ? "Teach this step" : playing ? "Pause" : "Play"}
            >
              {playing && !onAir ? icons.pause : icons.play}
            </button>
          )}
          <button
            type="button"
            className={control}
            onClick={() => open(index + 1)}
            disabled={last}
            aria-label="Next step"
          >
            {icons.next}
          </button>
          <p className="mr-auto px-2 text-muted tabular-nums">
            Step {index + 1} of {steps.length}
          </p>

          <div role="group" aria-label="How to learn" className="flex rounded-full bg-line/70 p-1">
            {(["watch", "try"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                disabled={m === "try" && clicks === 0}
                title={
                  m === "try" && clicks === 0 ? "This topic has no screens to click" : undefined
                }
                onClick={() => change(m)}
                className="min-h-9 cursor-pointer rounded-full px-3 font-semibold sm:px-4 disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-sm"
              >
                {m === "watch" ? "Watch" : "Try it"}
              </button>
            ))}
          </div>
          {watching && !onAir && (
            <>
              <select
                aria-label="Speed"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
                className="h-11 cursor-pointer rounded-lg bg-transparent font-semibold sm:px-2 hover:bg-line/60"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={control}
                onClick={() => setMuted(!muted)}
                aria-label={muted ? "Turn sound on" : "Turn sound off"}
              >
                {muted ? icons.muted : icons.sound}
              </button>
              <button
                type="button"
                className={control}
                onClick={music.toggle}
                disabled={muted}
                title={music.on ? "Turn music off" : "Turn music on"}
                aria-label={music.on ? "Turn music off" : "Turn music on"}
              >
                {music.on ? icons.music : icons.noMusic}
              </button>
            </>
          )}
          {canFillScreen && (
            <button type="button" className={control} onClick={fillScreen} aria-label="Full screen">
              {icons.fullScreen}
            </button>
          )}
        </div>

        <section aria-labelledby="step-title" className="mt-3 min-h-28">
          <h2 id="step-title" className="text-xl font-bold">
            <Rich html={step.title} />
          </h2>
          {/* A question is on the stage, with its explanation. */}
          {!step.quiz && <p className="mt-1 max-w-4xl text-lg leading-relaxed">{caption}</p>}
          {step.screenshot && step.bullets.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {step.bullets.map((point) => (
                <li key={point} className="rounded-lg bg-brand-soft px-3 py-1 text-brand-strong">
                  <Rich html={point} />
                </li>
              ))}
            </ul>
          )}
          {step.note && (step.screenshot || step.layout !== "POINTS") && (
            <p className="mt-3 max-w-4xl rounded-lg border border-line bg-surface px-4 py-2">
              <strong>Good to know:</strong> {step.note}
            </p>
          )}

          {!watching && !finished && !step.quiz && (
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {toClick ? (
                <>
                  <button
                    type="button"
                    className="btn-quiet"
                    disabled={done === index}
                    onClick={() =>
                      attempt.helped
                        ? tried(true)
                        : setTries({ ...tries, [index]: { ...attempt, helped: true } })
                    }
                  >
                    {attempt.helped ? "Click it for me" : "Show me"}
                  </button>
                  <p role="status">
                    {done === index
                      ? "That's right."
                      : attempt.helped
                        ? "Click the highlighted place."
                        : attempt.misses === 0
                          ? "Your turn: click the right place on the screenshot."
                          : attempt.misses === 1
                            ? "Not there. Have another look."
                            : `Not there. Look ${whereIs(step.target!)}.`}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => (last ? setFinished(true) : open(index + 1))}
                >
                  {last ? "Finish" : "Continue"}
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {live !== "off" && (
        <div className="mt-5 max-w-xl">
          <LiveInstructor
            name={instructor.name}
            sandbox={live === "sandbox"}
            avatar={avatar}
            videoRef={videoRef}
          />
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-start gap-3 border-t border-line pt-4">
        <details className="min-w-0 flex-1 basis-80">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold text-accent">
            All {steps.length} steps in this topic
          </summary>
          <ol className="mt-1 grid gap-x-4 sm:grid-cols-2 2xl:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => open(i)}
                  aria-current={i === index ? "step" : undefined}
                  className="flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-left leading-snug hover:bg-brand-soft aria-[current=step]:bg-brand-soft aria-[current=step]:font-semibold"
                >
                  <span className="w-5 shrink-0 text-right text-muted tabular-nums">{i + 1}</span>
                  <Rich className="min-w-0" html={s.title} />
                  {s.quiz && (
                    <span className="shrink-0 text-muted" title="A question">
                      {icons.question}
                    </span>
                  )}
                  {s.kind === "CLICK" && (
                    <span className="shrink-0 text-muted" title="A step to click">
                      {icons.click}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </details>
        {locked ? (
          <p className="py-2 text-muted">
            Answer {Math.ceil((questions.length * passMark!) / 100)} of {questions.length} questions
            correctly to complete this topic.
          </p>
        ) : (
          <form action={complete}>
            <button className="btn-quiet">{completeLabel}</button>
          </form>
        )}
      </div>
    </div>
  );
}

const PAPER = ["#4cd7f6", "#ffc65c", "#5fd690", "#ff8585", "#b39bff"];

function Celebration() {
  return (
    <>
      <div aria-hidden="true" className={styles.confetti}>
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              background: PAPER[i % PAPER.length],
              animationDelay: `${((i * 53) % 100) / 60}s`,
            }}
          />
        ))}
      </div>
      <svg aria-hidden="true" viewBox="-60 -68 120 132" className={styles.medal}>
        <path d="M-30-64-6-10h20L-8-64zM30-64 6-10h-20L8-64z" fill="#2f7df0" />
        <circle cy="20" r="40" fill="#f7b02c" />
        <circle cy="20" r="28" fill="#ffd778" />
        <path d="m0 0 6 14 15 1-12 10 4 14-13-8-13 8 4-14-12-10 15-1z" fill="#de8f17" />
      </svg>
    </>
  );
}

/** How far the buttons in the middle of the video go back and forward. */
const SKIP_SECONDS = 10;
const ZONES = ["back", "play", "forward"] as const;
type Zone = (typeof ZONES)[number];

const control =
  "grid size-11 cursor-pointer place-items-center rounded-full hover:bg-line/60 disabled:cursor-not-allowed disabled:opacity-40";
