"use client";

import { useRef, useState } from "react";
import type { Marked } from "@/lib/quiz";
import type { Step } from "./geometry";
import { Portrait, type Instructor } from "./portrait";
import styles from "./question.module.css";

/** An answer and what the server said about it, or only if it was correct, from an earlier visit. */
export type Outcome = { answer: number[]; marked: Marked } | { earlier: boolean };

type Props = {
  step: Step;
  instructor: Instructor;
  speaking: boolean;
  outcome: Outcome | null;
  /** The answer is on its way to the server. */
  busy: boolean;
  failed: boolean;
  onAnswer: (answer: number[]) => void;
  onContinue: () => void;
};

const HINTS = {
  choice: "Choose an answer.",
  multiple: "Choose all that fit.",
  sort: "Drag the card into a group, or click the group.",
  spot: "Click everything that's a risk.",
};

/** A question on the stage. The learner answers, and then sees what was right and why. */
export function Question(props: Props) {
  const { step, instructor, speaking, outcome, busy, failed, onAnswer, onContinue } = props;
  const quiz = step.quiz!;
  const given = outcome && "marked" in outcome ? outcome : null;
  /** Choice: the chosen options. Sort: the group of every item, or -1. Spot: the places found so far. */
  const [answer, setAnswer] = useState<number[]>(
    given?.answer ?? (quiz.type === "sort" ? quiz.items.map(() => -1) : []),
  );
  /** Spot: the places that were shown to the learner. */
  const [helped, setHelped] = useState<number[]>([]);

  const ready = quiz.type === "sort" ? !answer.includes(-1) : answer.length > 0;
  const hint = quiz.type === "choice" && quiz.multiple ? HINTS.multiple : HINTS[quiz.type];
  const correct = outcome && ("marked" in outcome ? outcome.marked.correct : outcome.earlier);

  function find(place: number, help = false) {
    if (quiz.type !== "spot" || outcome || answer.includes(place)) return;
    const found = [...answer, place];
    const shown = help ? [...helped, place] : helped;
    setAnswer(found);
    setHelped(shown);
    if (found.length === quiz.spots.length) onAnswer(found.filter((i) => !shown.includes(i)));
  }

  return (
    <div
      className={styles.question}
      data-type={quiz.type}
      data-picture={step.screenshot ? "" : undefined}
    >
      <header className={styles.head}>
        <div>
          <Portrait instructor={instructor} speaking={speaking} />
        </div>
        <div>
          <p className={styles.label}>{step.title}</p>
          <h2>{step.narration}</h2>
        </div>
      </header>

      <div className={styles.body}>
        {step.screenshot && quiz.type !== "spot" && (
          // The media route needs the learner's cookies, which Next's image optimizer doesn't send.
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.picture} src={step.screenshot.src} alt="" draggable={false} />
        )}
        {quiz.type === "choice" && (
          <ul className={styles.options}>
            {quiz.options.map((option, i) => {
              const chosen = answer.includes(i);
              const right = given?.marked.solution.includes(i);
              return (
                <li key={option}>
                  <button
                    type="button"
                    aria-pressed={chosen}
                    aria-disabled={outcome || busy ? true : undefined}
                    data-mark={given ? (right ? "right" : chosen ? "wrong" : "other") : undefined}
                    onClick={() => {
                      if (outcome || busy) return;
                      if (!quiz.multiple) setAnswer([i]);
                      else setAnswer(chosen ? answer.filter((a) => a !== i) : [...answer, i]);
                    }}
                  >
                    <span className={styles.letter} data-square={quiz.multiple ? "" : undefined}>
                      {given && (right || chosen) ? <Mark right={!!right} /> : "ABCDEF"[i]}
                    </span>
                    <span>{option}</span>
                    {given && right && <span className="sr-only">(right answer)</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {quiz.type === "sort" && (
          <Sort
            groups={quiz.groups}
            items={quiz.items}
            answer={answer}
            solution={given?.marked.solution ?? null}
            locked={!!outcome || busy}
            onChange={setAnswer}
          />
        )}
        {quiz.type === "spot" && (
          <Spot step={step} spots={quiz.spots} found={answer} done={!!outcome} onFind={find} />
        )}
      </div>

      <footer className={styles.foot} data-correct={outcome ? String(correct) : undefined}>
        <div role="status">
          {outcome ? (
            <>
              <strong>
                <Mark right={!!correct} />
                {correct
                  ? "That's right!"
                  : quiz.type === "spot"
                    ? "Now you know them."
                    : "Not quite."}
              </strong>{" "}
              {given ? given.marked.because : "You have already answered this question."}
            </>
          ) : failed ? (
            "That didn't work. Check your connection, and try again."
          ) : quiz.type === "spot" ? (
            `${answer.length} of ${quiz.spots.length} found. ${hint}`
          ) : (
            hint
          )}
        </div>
        {outcome ? (
          <button type="button" className={styles.go} onClick={onContinue}>
            Continue
          </button>
        ) : quiz.type === "spot" ? (
          <button
            type="button"
            className={styles.help}
            aria-disabled={busy || undefined}
            onClick={() => {
              if (busy) return;
              // If the last answer didn't arrive, send it again.
              if (failed) return onAnswer(answer.filter((i) => !helped.includes(i)));
              find(
                quiz.spots.findIndex((_, i) => !answer.includes(i)),
                true,
              );
            }}
          >
            {failed ? "Try again" : "Show me one"}
          </button>
        ) : (
          <button
            type="button"
            className={styles.go}
            disabled={!ready}
            // Not disabled while busy, so that it keeps the focus when it turns into "Continue".
            aria-disabled={busy || undefined}
            onClick={() => !busy && onAnswer(answer)}
          >
            {busy ? "Checking…" : "Check answer"}
          </button>
        )}
      </footer>
    </div>
  );
}

type SortProps = {
  groups: [string, string];
  items: string[];
  answer: number[];
  solution: number[] | null;
  locked: boolean;
  onChange: (answer: number[]) => void;
};

function Sort({ groups, items, answer, solution, locked, onChange }: SortProps) {
  const next = answer.indexOf(-1);
  const card = useRef<HTMLDivElement>(null);
  const start = useRef<[number, number] | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const put = (item: number, group: number) =>
    onChange(answer.map((g, i) => (i === item ? group : g)));

  const groupAt = (event: React.PointerEvent) => {
    const at = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find((e): e is HTMLElement => e instanceof HTMLElement && e.dataset.group !== undefined);
    return at ? Number(at.dataset.group) : null;
  };

  return (
    <div className={styles.sort}>
      {!solution && (
        <div className={styles.deck}>
          {next === -1 ? (
            <p>All sorted. Click a card to take it back.</p>
          ) : (
            <div
              key={next}
              ref={card}
              className={styles.card}
              onPointerDown={(event) => {
                if (locked) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                start.current = [event.clientX, event.clientY];
              }}
              onPointerMove={(event) => {
                if (!start.current) return;
                const [x, y] = [event.clientX - start.current[0], event.clientY - start.current[1]];
                card.current!.style.transform = `translate(${x}px, ${y}px) rotate(${x / 50}deg)`;
                setOver(groupAt(event));
              }}
              onPointerUp={(event) => {
                if (!start.current) return;
                start.current = null;
                setOver(null);
                card.current!.style.transform = "";
                const group = groupAt(event);
                if (group !== null) put(next, group);
              }}
              onPointerCancel={() => {
                start.current = null;
                setOver(null);
                card.current!.style.transform = "";
              }}
            >
              <span>
                {next + 1} of {items.length}
              </span>
              {items[next]}
            </div>
          )}
        </div>
      )}
      <div className={styles.groups}>
        {groups.map((name, group) => (
          <section key={name} data-group={group} data-over={over === group ? "" : undefined}>
            <h3>
              {next === -1 || locked ? (
                name
              ) : (
                <button
                  type="button"
                  aria-label={`Put "${items[next]}" in: ${name}`}
                  onClick={() => put(next, group)}
                >
                  {name}
                </button>
              )}
            </h3>
            <ul>
              {items.map((item, i) => {
                if (answer[i] !== group) return null;
                const right = solution && solution[i] === group;
                return (
                  <li key={item}>
                    <button
                      type="button"
                      aria-disabled={locked ? true : undefined}
                      title={locked ? undefined : "Take it back"}
                      data-mark={solution ? (right ? "right" : "wrong") : undefined}
                      onClick={() => !locked && put(i, -1)}
                    >
                      {solution && <Mark right={!!right} />}
                      <span>
                        {item}
                        {solution && !right && <em> → {groups[solution[i]]}</em>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

type SpotProps = {
  step: Step;
  spots: { name: string; because: string; area: [number, number, number, number] }[];
  found: number[];
  done: boolean;
  onFind: (place: number) => void;
};

function Spot({ step, spots, found, done, onFind }: SpotProps) {
  const [miss, setMiss] = useState<{ key: number; x: number; y: number } | null>(null);
  const { src, width, height } = step.screenshot!;
  const latest = found.at(-1);
  return (
    <div className={styles.spot}>
      <div
        className={styles.scene}
        style={{ aspectRatio: `${width} / ${height}`, ["--shape" as string]: width / height }}
        onClick={(event) => {
          if (done || event.target instanceof HTMLButtonElement) return;
          const box = event.currentTarget.getBoundingClientRect();
          setMiss({ key: Date.now(), x: event.clientX - box.left, y: event.clientY - box.top });
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} />
        {spots.map(({ name, area: [left, top, right, bottom] }, i) => (
          <button
            key={name}
            type="button"
            aria-label={found.includes(i) ? `Found: ${name}` : `Place ${i + 1} in the picture`}
            data-found={found.includes(i) ? "" : undefined}
            style={{
              left: `${left * 100}%`,
              top: `${top * 100}%`,
              width: `${(right - left) * 100}%`,
              height: `${(bottom - top) * 100}%`,
            }}
            onClick={() => onFind(i)}
          >
            {found.includes(i) && <b>{found.indexOf(i) + 1}</b>}
          </button>
        ))}
        {miss && (
          <span
            key={miss.key}
            className={styles.miss}
            style={{ left: miss.x, top: miss.y }}
            onAnimationEnd={() => setMiss(null)}
          >
            That&apos;s fine
          </span>
        )}
      </div>
      <ol className={styles.found}>
        {spots.map((_, n) => {
          const spot = spots[found[n]];
          return (
            <li
              key={n}
              data-found={spot ? "" : undefined}
              data-latest={spot && found[n] === latest ? "" : undefined}
            >
              <b>{n + 1}</b>
              {spot ? (
                <span>
                  <strong>{spot.name}.</strong> {spot.because}
                </span>
              ) : (
                <span>?</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Mark({ right }: { right: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={styles.mark}
      data-right={right ? "" : undefined}
    >
      <circle cx="10" cy="10" r="10" />
      <path d={right ? "m5.5 10.4 3 3 6-6.6" : "m6.5 6.5 7 7m0-7-7 7"} />
    </svg>
  );
}
