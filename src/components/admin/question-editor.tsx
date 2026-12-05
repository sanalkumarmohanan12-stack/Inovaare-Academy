"use client";

import type { DraftStep } from "@/lib/studio/draft";
import { Field, Glyph, IconButton, replaceAt } from "./ui";

type Question = Extract<DraftStep, { type: "question" }>;
type Quiz = Question["quiz"];

const KINDS = { choice: "Choose the answer", sort: "Sort cards into two groups" } as const;

export function QuestionEditor({
  step,
  onChange,
}: {
  step: Question;
  onChange: (step: Question) => void;
}) {
  const { quiz } = step;
  const set = (changed: Quiz) => onChange({ ...step, quiz: changed });

  function change(type: Quiz["type"]) {
    if (type === quiz.type) return;
    if (type === "choice") {
      const items = quiz.type === "sort" ? quiz.items : [];
      const options = items.slice(0, 6).map((i) => ({ text: i.text, right: i.group === 0 }));
      while (options.length < 3) options.push({ text: "", right: options.length === 0 });
      return set({ type, options });
    }
    const options = quiz.type === "choice" ? quiz.options : [];
    const items = options.map((o) => ({
      text: o.text,
      group: o.right ? (0 as const) : (1 as const),
    }));
    while (items.length < 4) items.push({ text: "", group: 0 });
    set({ type, groups: ["Yes", "No"], items });
  }

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Kind of question"
        className="flex w-fit flex-wrap gap-1 rounded-xl bg-line/60 p-1"
      >
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={quiz.type === type}
            onClick={() => change(type)}
            className="min-h-9 cursor-pointer rounded-lg px-3 font-semibold aria-pressed:bg-surface aria-pressed:text-brand aria-pressed:shadow-sm"
          >
            {KINDS[type]}
          </button>
        ))}
      </div>

      {quiz.type === "choice" ? (
        <fieldset>
          <legend className="mb-1.5 font-semibold">
            Answers <span className="font-normal text-muted">– tick every right one</span>
          </legend>
          <ul className="space-y-2">
            {quiz.options.map((option, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  aria-label={`Answer ${i + 1} is right`}
                  className="size-5.5 shrink-0 cursor-pointer accent-[#2c8a59]"
                  checked={option.right}
                  onChange={(event) =>
                    set({
                      ...quiz,
                      options: replaceAt(quiz.options, i, {
                        ...option,
                        right: event.target.checked,
                      }),
                    })
                  }
                />
                <input
                  aria-label={`Answer ${i + 1}`}
                  placeholder={
                    option.right ? "The right answer" : "A mistake that people really make"
                  }
                  maxLength={160}
                  className={`field min-h-10 ${option.right ? "border-[#2c8a59] bg-[#eef8f2]" : ""}`}
                  value={option.text}
                  onChange={(event) =>
                    set({
                      ...quiz,
                      options: replaceAt(quiz.options, i, { ...option, text: event.target.value }),
                    })
                  }
                />
                <IconButton
                  name="trash"
                  danger
                  label="Remove answer"
                  disabled={quiz.options.length < 3}
                  onClick={() => set({ ...quiz, options: quiz.options.filter((_, k) => k !== i) })}
                />
              </li>
            ))}
          </ul>
          {quiz.options.length < 6 && (
            <Add
              onClick={() =>
                set({ ...quiz, options: [...quiz.options, { text: "", right: false }] })
              }
            >
              Add an answer
            </Add>
          )}
        </fieldset>
      ) : (
        <fieldset>
          <legend className="mb-1.5 font-semibold">
            Cards <span className="font-normal text-muted">– choose the right group for each</span>
          </legend>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {quiz.groups.map((group, i) => (
              <input
                key={i}
                aria-label={`Name of group ${i + 1}`}
                placeholder={`Group ${i + 1}`}
                maxLength={40}
                className="field min-h-10 font-semibold"
                value={group}
                onChange={(event) =>
                  set({
                    ...quiz,
                    groups: replaceAt(quiz.groups, i, event.target.value) as [string, string],
                  })
                }
              />
            ))}
          </div>
          <ul className="space-y-2">
            {quiz.items.map((item, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  aria-label={`Card ${i + 1}`}
                  placeholder="A few words"
                  maxLength={120}
                  className="field min-h-10"
                  value={item.text}
                  onChange={(event) =>
                    set({
                      ...quiz,
                      items: replaceAt(quiz.items, i, { ...item, text: event.target.value }),
                    })
                  }
                />
                <select
                  aria-label={`Group of card ${i + 1}`}
                  className="min-h-10 w-36 shrink-0 cursor-pointer rounded-lg border border-field bg-surface px-2"
                  value={item.group}
                  onChange={(event) =>
                    set({
                      ...quiz,
                      items: replaceAt(quiz.items, i, {
                        ...item,
                        group: event.target.value === "0" ? 0 : 1,
                      }),
                    })
                  }
                >
                  {quiz.groups.map((group, g) => (
                    <option key={g} value={g}>
                      {group || `Group ${g + 1}`}
                    </option>
                  ))}
                </select>
                <IconButton
                  name="trash"
                  danger
                  label="Remove card"
                  disabled={quiz.items.length < 3}
                  onClick={() => set({ ...quiz, items: quiz.items.filter((_, k) => k !== i) })}
                />
              </li>
            ))}
          </ul>
          {quiz.items.length < 8 && (
            <Add onClick={() => set({ ...quiz, items: [...quiz.items, { text: "", group: 0 }] })}>
              Add a card
            </Add>
          )}
        </fieldset>
      )}

      <Field
        label="Why is that right?"
        hint="Learners see and hear this after their answer."
        lines={2}
        max={600}
        value={step.because}
        onChange={(because) => onChange({ ...step, because })}
      />
    </div>
  );
}

function Add({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-brand hover:bg-brand-soft"
    >
      <Glyph name="plus" className="size-4.5" />
      {children}
    </button>
  );
}
