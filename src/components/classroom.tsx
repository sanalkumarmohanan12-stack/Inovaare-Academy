"use client";

import { useState } from "react";
import { useLiveAvatar } from "./use-live-avatar";

type Section = { id: string; title: string; narration: string };

type Props = {
  lessonId: string;
  instructorName: string;
  sections: Section[];
  availability: "off" | "sandbox" | "live";
};

export function Classroom({ lessonId, instructorName, sections, availability }: Props) {
  const { videoRef, ...avatar } = useLiveAvatar(lessonId);
  const [current, setCurrent] = useState(0);
  const live = avatar.status === "live";
  const section = sections[current];

  function open(index: number) {
    setCurrent(index);
    if (live) avatar.speak(sections[index].narration);
  }

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[5fr_3fr]">
      <div className="min-w-0">
        <div className="relative aspect-video max-h-[70dvh] w-full overflow-hidden rounded-xl bg-stage text-white">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            aria-label={`Live video of ${instructorName}, your AI instructor`}
            className={`size-full object-contain ${live ? "" : "invisible"}`}
          />
          {live ? (
            <p className="absolute top-3 left-3 rounded-md bg-stage/80 px-2.5 py-1 text-sm font-semibold">
              {instructorName} (AI){avatar.speaking ? " is speaking" : " is listening"}
            </p>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
              {availability === "off" ? (
                <p className="max-w-sm">
                  The live instructor isn&apos;t set up yet. You can read every
                  section of the lesson here.
                </p>
              ) : avatar.status === "connecting" ? (
                <>
                  <p role="status">{instructorName} is joining…</p>
                  <button type="button" className="btn-quiet" onClick={avatar.stop}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <p className="max-w-sm">
                    {instructorName} teaches this lesson live and answers your
                    questions.
                  </p>
                  <button type="button" className="btn" onClick={avatar.start}>
                    Start live session
                  </button>
                  {availability === "sandbox" && (
                    <p className="text-sm text-white/70">
                      Test mode: sessions end after about a minute.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {avatar.notice && (
          <p role="alert" className="mt-3 rounded-lg bg-brand-soft px-4 py-3">
            {avatar.notice}
          </p>
        )}

        {live && (
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-quiet"
              aria-pressed={avatar.micOn}
              onClick={avatar.toggleMic}
            >
              {avatar.micOn ? "Mute microphone" : "Ask out loud"}
            </button>
            <button
              type="button"
              className="btn-quiet"
              onClick={avatar.interrupt}
              disabled={!avatar.speaking}
            >
              Stop talking
            </button>
            <button type="button" className="btn-quiet" onClick={avatar.stop}>
              End session
            </button>
          </div>
        )}

        {section && (
          <section className="mt-8" aria-labelledby="section-title">
            <h2 id="section-title" className="text-2xl font-bold">
              {section.title}
            </h2>
            <p className="mt-3 max-w-prose text-lg leading-relaxed">
              {section.narration}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {live && (
                <button type="button" className="btn" onClick={() => open(current)}>
                  Teach this section
                </button>
              )}
              <button
                type="button"
                className="btn-quiet"
                onClick={() => open(current + 1)}
                disabled={current === sections.length - 1}
              >
                Next section
              </button>
            </div>
          </section>
        )}
      </div>

      <div className="space-y-8">
        <nav aria-label="Lesson sections">
          <h2 className="text-lg font-bold">In this lesson</h2>
          <ol className="mt-3 space-y-1">
            {sections.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => open(i)}
                  aria-current={i === current ? "step" : undefined}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-soft aria-[current=step]:bg-brand-soft aria-[current=step]:font-semibold"
                >
                  <span className="text-muted tabular-nums">{i + 1}</span>
                  {s.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {(live || avatar.messages.length > 0) && (
          <section aria-labelledby="conversation">
            <h2 id="conversation" className="text-lg font-bold">
              Conversation
            </h2>
            <ul
              aria-live="polite"
              className="mt-3 flex max-h-80 flex-col gap-3 overflow-y-auto"
            >
              {avatar.messages.map((m) => (
                <li key={m.id}>
                  <span className="block text-sm font-semibold text-muted">
                    {m.from === "learner" ? "You" : instructorName}
                  </span>
                  {m.text}
                </li>
              ))}
            </ul>
            {live && (
              <form
                className="mt-4 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const question = String(new FormData(form).get("question")).trim();
                  if (!question) return;
                  avatar.ask(question);
                  form.reset();
                }}
              >
                <input
                  className="field"
                  name="question"
                  aria-label={`Ask ${instructorName} a question`}
                  placeholder="Type a question"
                  autoComplete="off"
                  maxLength={500}
                />
                <button className="btn">Ask</button>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
