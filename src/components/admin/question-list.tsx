"use client";

import { useEffect } from "react";
import { newQuestion, unfinishedQuestion, type DraftQuestion } from "@/lib/studio/draft";
import { QuestionEditor } from "./question-editor";
import { Field, Glyph, IconButton, moved } from "./ui";

type Props = {
  questions: DraftQuestion[];
  max: number;
  /** The question that is open for editing. */
  open: string | null;
  onOpen: (id: string | null) => void;
  onChange: (edit: (questions: DraftQuestion[]) => DraftQuestion[]) => void;
  /** Deletes a question, which can be taken back. */
  onDelete: (id: string) => void;
};

/** The questions of a knowledge check or of the final assessment. Each one opens for editing. */
export function QuestionList({ questions, max, open, onOpen, onChange, onDelete }: Props) {
  // Show a question that was opened from elsewhere, such as the list of what is missing.
  useEffect(() => {
    if (open) document.getElementById(open)?.scrollIntoView({ block: "nearest" });
  }, [open]);

  function add() {
    const question = newQuestion();
    onChange((all) => [...all, question]);
    onOpen(question.id);
  }

  return (
    <>
      <ol className="mt-4 space-y-3">
        {questions.map((question, i) => {
          const missing = unfinishedQuestion(question);
          const isOpen = open === question.id;
          const set = (changed: DraftQuestion) =>
            onChange((all) => all.map((q) => (q.id === changed.id ? changed : q)));
          return (
            <li
              key={question.id}
              id={question.id}
              className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgb(16_24_40/0.04)]"
            >
              <div className="flex items-center gap-2 pr-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => onOpen(isOpen ? null : question.id)}
                  className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-4 text-left"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-accent">
                    <Glyph name="question" className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-muted">Question {i + 1}</span>
                    <span className="block truncate font-semibold">
                      {question.script.trim() || (
                        <span className="font-normal text-muted">No question yet</span>
                      )}
                    </span>
                  </span>
                  {missing ? (
                    <span className="shrink-0 rounded-full bg-[#fdf0f0] px-2.5 py-0.5 text-sm font-semibold text-[#a3292c]">
                      {missing}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-[#e0f4e8] px-2.5 py-0.5 text-sm font-semibold text-[#17613a]">
                      Ready
                    </span>
                  )}
                </button>
                <IconButton
                  name="up"
                  label="Move question up"
                  disabled={i === 0}
                  onClick={() => onChange((all) => moved(all, i, -1))}
                />
                <IconButton
                  name="down"
                  label="Move question down"
                  disabled={i === questions.length - 1}
                  onClick={() => onChange((all) => moved(all, i, 1))}
                />
                <IconButton
                  name="trash"
                  danger
                  label="Delete question"
                  onClick={() => onDelete(question.id)}
                />
              </div>
              {isOpen && (
                <div className="space-y-4 border-t border-line px-4 pt-4 pb-5">
                  <Field
                    label="Question"
                    lines={2}
                    max={300}
                    placeholder="What should learners know?"
                    value={question.script}
                    onChange={(script) => set({ ...question, script })}
                  />
                  <QuestionEditor step={question} onChange={set} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {questions.length < max && (
        <button type="button" onClick={add} className="btn-quiet mt-4 gap-1.5">
          <Glyph name="plus" className="size-4.5" />
          Add a question
        </button>
      )}
    </>
  );
}
