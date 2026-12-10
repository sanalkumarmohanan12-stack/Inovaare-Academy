"use client";

import { useRef, useState } from "react";
import type { Marked } from "@/lib/quiz";
import type { Step } from "./geometry";
import { Portrait, type Instructor } from "./portrait";
import styles from "./question.module.css";
import { Rich } from "../rich";

/** An answer and what the server said about it, or only if it was correct, from an earlier visit. */
export type Outcome = { answer: number[]; marked: Marked } | { earlier: boolean };

type Props = {
  step: Step;
  instructor: Instructor;
  speaking: boolean;
  outcome: Outcome | null;
  /** In a knowledge check, after a wrong answer: how many more times the learner can answer. */
  left: number | null;
  /** A knowledge check, where the right answer is only shown after a few tries. */
  practice: boolean;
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
  match: "Drag each card onto its match, or click a card and then its place.",
  spot: "Click everything that's a risk.",
};

/** A question on the stage. The learner answers, and then sees what was right and why. */
export function Question(props: Props) {
  const {
    step,
    instructor,
    speaking,
    outcome,
    left,
    practice,
    busy,
    failed,
    onAnswer,
    onContinue,
  } = props;
  const quiz = step.quiz!;
  const given = outcome && "marked" in outcome ? outcome : null;
  /** Choice: the chosen options. Sort: the group of every item, or -1. Spot: the places found so far. */
  const [answer, setAnswer] = useState<number[]>(
    given?.answer ??
      (quiz.type === "sort"
        ? quiz.items.map(() => -1)
        : quiz.type === "match"
          ? quiz.lefts.map(() => -1)
          : []),
  );
  /** Spot: the places that were shown to the learner. */
  const [helped, setHelped] = useState<number[]>([]);

  const ready =
    quiz.type === "sort" || quiz.type === "match" ? !answer.includes(-1) : answer.length > 0;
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
          <p className={styles.label}>
            <Rich html={step.title} />
          </p>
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
        {quiz.type === "match" && (
          <Match
            lefts={quiz.lefts}
            rights={quiz.rights}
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

      <footer
        className={styles.foot}
        data-correct={outcome ? String(correct) : left ? "false" : undefined}
      >
        <div role="status">
          {outcome ? (
            <>
              <strong>
                <Mark right={!!correct} />
                {correct
                  ? "That's right!"
                  : quiz.type === "spot"
                    ? "Now you know them."
                    : practice
                      ? "Here is the right answer."
                      : "Not quite."}
              </strong>{" "}
              {given ? given.marked.because : "You have already answered this question."}
            </>
          ) : failed ? (
            "That didn't work. Check your connection, and try again."
          ) : left ? (
            <>
              <strong>
                <Mark right={false} />
                Not quite. Try again.
              </strong>{" "}
              {left === 1
                ? "One more try, and then you'll see the right answer."
                : `You can try ${left} more times.`}
            </>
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

type MatchProps = {
  lefts: string[];
  /** The cards, shuffled. */
  rights: string[];
  /** The card on each thing on the left, or -1. */
  answer: number[];
  solution: number[] | null;
  locked: boolean;
  onChange: (answer: number[]) => void;
};

/**
 * Matching: cards are dragged onto the things on the left. A card can also be clicked and then its place, and a card
 * that was placed can be dragged on or clicked to take it back.
 */
function Match({ lefts, rights, answer, solution, locked, onChange }: MatchProps) {
  /** The card that was clicked, waiting for its place. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const drag = useRef<{ card: number; x: number; y: number; moved: boolean } | null>(null);
  const loose = rights.map((_, card) => card).filter((card) => !answer.includes(card));

  /** Puts a card on a place. A card that was there goes back, or to where the new one came from. */
  function put(card: number, place: number) {
    const from = answer.indexOf(card);
    const there = answer[place];
    onChange(
      answer.map((c, i) => (i === place ? card : i === from ? (there === -1 ? -1 : there) : c)),
    );
    setChosen(null);
  }
  const takeBack = (place: number) => onChange(answer.map((c, i) => (i === place ? -1 : c)));

  const placeAt = (event: React.PointerEvent) => {
    const at = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find((e): e is HTMLElement => e instanceof HTMLElement && e.dataset.place !== undefined);
    return at ? Number(at.dataset.place) : null;
  };

  /** A card that can be dragged, in the pile or on a place. */
  const card = (index: number, place: number | null) => {
    const right = solution && place !== null ? solution[place] === index : null;
    return (
      <button
        key={index}
        type="button"
        className={styles.matchCard}
        aria-pressed={place === null ? chosen === index : undefined}
        aria-disabled={locked ? true : undefined}
        aria-label={
          place === null
            ? `Card: ${rights[index]}`
            : `${rights[index]}, on ${lefts[place]}${locked ? "" : ". Click to take it back"}`
        }
        data-mark={right === null ? undefined : right ? "right" : "wrong"}
        onPointerDown={(event) => {
          if (locked) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { card: index, x: event.clientX, y: event.clientY, moved: false };
        }}
        onPointerMove={(event) => {
          const d = drag.current;
          if (!d || d.card !== index) return;
          const [x, y] = [event.clientX - d.x, event.clientY - d.y];
          if (!d.moved && Math.hypot(x, y) < 6) return;
          d.moved = true;
          event.currentTarget.style.transform = `translate(${x}px, ${y}px) rotate(${x / 60}deg)`;
          event.currentTarget.dataset.dragging = "";
          setOver(placeAt(event));
        }}
        onPointerUp={(event) => {
          const d = drag.current;
          drag.current = null;
          setOver(null);
          event.currentTarget.style.transform = "";
          delete event.currentTarget.dataset.dragging;
          if (!d || locked) return;
          if (!d.moved) {
            // A click: choose the card, or take it back from its place.
            if (place !== null) takeBack(place);
            else setChosen(chosen === index ? null : index);
            return;
          }
          const target = placeAt(event);
          if (target !== null) put(index, target);
          else if (place !== null) takeBack(place);
        }}
        onPointerCancel={(event) => {
          drag.current = null;
          setOver(null);
          event.currentTarget.style.transform = "";
          delete event.currentTarget.dataset.dragging;
        }}
        onKeyDown={(event) => {
          // Pointer events don't come from the keyboard, so Enter and Space do what a click does.
          if (locked || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          if (place !== null) takeBack(place);
          else setChosen(chosen === index ? null : index);
        }}
      >
        {solution && place !== null && <Mark right={!!right} />}
        <span>{rights[index]}</span>
      </button>
    );
  };

  return (
    <div className={styles.match}>
      {!solution && (
        <div className={styles.pile} aria-label="Cards to match" role="group">
          {loose.length === 0 ? (
            <p>All matched. Drag a card back, or click it.</p>
          ) : (
            loose.map((index) => card(index, null))
          )}
        </div>
      )}
      <ol className={styles.pairs}>
        {lefts.map((left, place) => {
          const placed = answer[place];
          const right = solution?.[place];
          return (
            <li key={left}>
              <span className={styles.left}>{left}</span>
              <div
                className={styles.place}
                data-place={place}
                data-over={over === place ? "" : undefined}
                data-filled={placed !== -1 ? "" : undefined}
              >
                {placed !== -1 ? (
                  card(placed, place)
                ) : (
                  <button
                    type="button"
                    className={styles.slot}
                    aria-disabled={locked || chosen === null ? true : undefined}
                    aria-label={
                      chosen === null
                        ? `Place for the match of ${left}`
                        : `Put "${rights[chosen]}" on ${left}`
                    }
                    onClick={() => !locked && chosen !== null && put(chosen, place)}
                  >
                    {chosen === null ? "Drop here" : "Put it here"}
                  </button>
                )}
                {solution && right !== undefined && right !== placed && <em>→ {rights[right]}</em>}
              </div>
            </li>
          );
        })}
      </ol>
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
