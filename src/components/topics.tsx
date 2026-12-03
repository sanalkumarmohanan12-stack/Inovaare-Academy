"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Outline } from "@/lib/courses";

type Course = Outline["courses"][number];
type Lesson = Course["modules"][number]["lessons"][number];

const lessonsOf = (course: Course) => course.modules.flatMap((m) => m.lessons);

/** Everything there is to learn about a product, in order. */
export function Topics({ outline }: { outline: Outline }) {
  const { lesson: current } = useParams<{ lesson?: string }>();
  const [shown, setShown] = useState(false); // On phones, the list starts closed.
  /** Parts of the walkthrough that were opened or closed by hand. */
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const panel = useRef<HTMLDivElement>(null);

  const introduction = outline.courses.filter((c) => c.kind === "INTRODUCTION");
  const walkthrough = outline.courses.filter((c) => c.kind === "WALKTHROUGH");
  const lessons = outline.courses.flatMap(lessonsOf);
  const completed = lessons.filter((l) => l.completed).length;
  const percent = Math.floor((completed / lessons.length) * 100);

  // Keep the current topic in view, without moving the page.
  useEffect(() => {
    const box = panel.current;
    const item = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !item) return;
    const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 60 || top > box.clientHeight - 80) box.scrollTop += top - box.clientHeight / 3;
  }, [current, shown]);

  const topic = (lesson: Lesson) => (
    <li key={lesson.id}>
      <Link
        href={`/products/${outline.slug}/${lesson.id}`}
        aria-current={lesson.id === current ? "page" : undefined}
        onClick={() => setShown(false)}
        className="group flex items-start gap-3 rounded-lg px-3 py-2 leading-snug hover:bg-brand-soft/70 aria-[current]:bg-brand aria-[current]:text-white"
      >
        <Mark completed={lesson.completed} />
        <span className="min-w-0 flex-1">
          <span className="block group-aria-[current]:font-semibold">{lesson.title}</span>
          {lesson.role && (
            <span className="text-sm text-muted group-aria-[current]:text-white/85">
              {lesson.role}
            </span>
          )}
        </span>
        <span className="shrink-0 text-sm text-muted tabular-nums group-aria-[current]:text-white/85">
          {lesson.minutes} min
        </span>
      </Link>
    </li>
  );

  return (
    <div className="flex shrink-0 flex-col border-line bg-surface max-lg:border-b lg:w-84 lg:border-r">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xl font-bold">{outline.name}</p>
          <button
            type="button"
            aria-expanded={shown}
            aria-controls="topics"
            onClick={() => setShown(!shown)}
            className="btn-quiet shrink-0 px-4 lg:hidden"
          >
            {shown ? "Close" : "Topics"}
          </button>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <progress
            className="progress"
            value={completed}
            max={lessons.length}
            aria-label={`Your progress in ${outline.name}`}
          />
          <span className="text-sm font-semibold tabular-nums">{percent}%</span>
        </div>
      </div>

      <nav
        id="topics"
        ref={panel}
        aria-label={`Topics in ${outline.name}`}
        className={`min-h-0 flex-1 overflow-y-auto px-2 pt-3 pb-6 max-lg:max-h-[60dvh] lg:block ${shown ? "" : "hidden"}`}
      >
        {introduction
          .flatMap((c) => c.modules)
          .map((module) => (
            <section key={module.id} className="mb-4" aria-labelledby={module.id}>
              <h2 id={module.id} className="px-3 pb-1 font-bold">
                {module.title}
              </h2>
              <ol>{module.lessons.map(topic)}</ol>
            </section>
          ))}

        {walkthrough.length > 0 && (
          <section aria-labelledby="walkthrough">
            <h2 id="walkthrough" className="px-3 pb-1 font-bold">
              Product walkthrough
            </h2>
            <ol>
              {walkthrough.map((course) => {
                const mine = lessonsOf(course);
                const here = mine.some((l) => l.id === current);
                const open = opened[course.id] ?? here;
                const done = mine.filter((l) => l.completed).length;
                return (
                  <li key={course.id}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpened({ ...opened, [course.id]: !open })}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-soft/70"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          className={`size-5 shrink-0 text-brand transition-transform ${open ? "rotate-90" : ""}`}
                        >
                          <path
                            d="m7.5 5 5 5-5 5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className="min-w-0 flex-1 font-semibold">{course.title}</span>
                        <span className="text-sm text-muted tabular-nums">
                          {done}/{mine.length}
                        </span>
                      </button>
                    </h3>
                    {open && (
                      <ol className="mb-2 ml-5 border-l border-line pl-1">{mine.map(topic)}</ol>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </nav>
    </div>
  );
}

function Mark({ completed }: { completed: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      role={completed ? "img" : undefined}
      aria-label={completed ? "Complete" : undefined}
      aria-hidden={completed ? undefined : true}
      className="mt-px size-5 shrink-0 text-brand group-aria-[current]:text-white"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {completed ? (
        <>
          <circle cx="10" cy="10" r="9" fill="currentColor" />
          <path
            d="m6 10.3 2.8 2.7L14 7.4"
            strokeWidth="2"
            className="stroke-white group-aria-[current]:stroke-brand"
          />
        </>
      ) : (
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" opacity="0.5" />
      )}
    </svg>
  );
}
