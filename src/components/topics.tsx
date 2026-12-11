"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, ViewTransition } from "react";
import type { Outline } from "@/lib/courses";
import { productName } from "@/lib/page-transitions";
import { SectionIcon, TopicIcon } from "./topic-icons";
import { TopicsRoll } from "./topics-roll";
import styles from "./topics.module.css";

type Course = Outline["courses"][number];
type Lesson = Course["modules"][number]["lessons"][number];

const lessonsOf = (course: Course) => course.modules.flatMap((m) => m.lessons);

type Module = Course["modules"][number];
type Part =
  | { id: string; title: string; lessons: Lesson[]; subsections?: undefined }
  | { id: string; title: string; subsections: Module[] };

/** The sections of the introduction: a module, or the modules that follow each other with the same section. */
function partsOf(modules: Module[]) {
  const parts: Part[] = [];
  for (const m of modules) {
    const last = parts.at(-1);
    if (m.part === null) parts.push({ id: m.id, title: m.title, lessons: m.lessons });
    else if (last?.subsections && last.title === m.part) last.subsections.push(m);
    else parts.push({ id: `part-${m.id}`, title: m.part, subsections: [m] });
  }
  return parts;
}

/** Everything there is to learn about a product, as a tree. The subsection with the current topic is open. */
export function Topics({
  outline,
  base = `/products/${outline.slug}`,
  roll = false,
}: {
  outline: Pick<Outline, "slug" | "name" | "courses">;
  /** Where the pages of the topics are. */
  base?: string;
  /** The twins roll the topics down when the training opens: in the Learning Studio. */
  roll?: boolean;
}) {
  const { lesson: current } = useParams<{ lesson?: string }>();
  const [shown, setShown] = useState(false); // On phones, the list starts closed.
  /** Subsections that were opened or closed by hand. */
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const panel = useRef<HTMLDivElement>(null);

  const introduction = outline.courses.filter((c) => c.kind === "INTRODUCTION");
  const walkthrough = outline.courses.filter((c) => c.kind === "WALKTHROUGH");
  const assessment = outline.courses.filter((c) => c.kind === "ASSESSMENT");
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
        href={`${base}/${lesson.id}`}
        aria-current={lesson.id === current ? "page" : undefined}
        onClick={() => setShown(false)}
        className={`${styles.topic} group flex items-start gap-2 rounded-lg px-2 py-2 leading-snug`}
      >
        <TopicIcon title={lesson.title} />
        <span className="min-w-0 flex-1">
          <span className="block group-aria-[current]:font-semibold">{lesson.title}</span>
          {lesson.role && <span className="text-[0.8125rem] text-muted">{lesson.role}</span>}
        </span>
        <span className="shrink-0 text-[0.8125rem] leading-5 text-muted tabular-nums">
          {lesson.completed ? <Tick /> : `${lesson.minutes} min`}
        </span>
      </Link>
    </li>
  );

  const count = (topics: Lesson[]) => (
    <span className="text-[0.8125rem] leading-5 font-normal text-muted tabular-nums">
      {topics.filter((l) => l.completed).length}/{topics.length}
    </span>
  );

  /** A section is always open. */
  const section = (
    { id, title, topics }: { id: string; title: string; topics: Lesson[] },
    items = topics.map(topic),
  ) => (
    <li key={id}>
      <h2
        className={`${styles.section} flex items-start gap-2 rounded-lg px-2 py-2.5 text-[0.9375rem] leading-snug font-bold`}
      >
        <SectionIcon title={title} />
        <span className="min-w-0 flex-1">{title}</span>
        {count(topics)}
      </h2>
      <ol className={styles.branch}>{items}</ol>
    </li>
  );

  /** A subsection opens and closes. */
  const subsection = ({ id, title, topics }: { id: string; title: string; topics: Lesson[] }) => {
    const open = opened[id] ?? topics.some((l) => l.id === current);
    return (
      <li key={id}>
        <h3>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpened({ ...opened, [id]: !open })}
            className={`${styles.subsection} flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-left leading-snug font-semibold`}
          >
            <Arrow open={open} />
            <TopicIcon title={title} />
            <span className="min-w-0 flex-1">{title}</span>
            {count(topics)}
          </button>
        </h3>
        {open && <ol className={styles.branch}>{topics.map(topic)}</ol>}
      </li>
    );
  };

  return (
    <div
      className={`${styles.panel} night flex shrink-0 flex-col lg:w-92 [&_:focus-visible]:-outline-offset-2`}
    >
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <ViewTransition {...productName(outline.slug)}>
            <p className="text-xl font-bold">{outline.name}</p>
          </ViewTransition>
          <button
            type="button"
            aria-expanded={shown}
            aria-controls="topics"
            onClick={() => setShown(!shown)}
            className="min-h-11 shrink-0 cursor-pointer rounded-lg border border-line px-4 font-semibold hover:border-brand hover:text-accent lg:hidden"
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
        data-rolled={roll ? "" : undefined}
        aria-label={`Topics in ${outline.name}`}
        className={`${styles.list} min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--color-line)_transparent] px-2 pt-3 pb-6 max-lg:max-h-[60dvh] lg:block ${shown ? "" : "hidden"}`}
      >
        <ol className="space-y-4 text-sm">
          {partsOf(introduction.flatMap((c) => c.modules)).map((part) =>
            part.subsections
              ? section(
                  {
                    id: part.id,
                    title: part.title,
                    topics: part.subsections.flatMap((m) => m.lessons),
                  },
                  part.subsections.map(({ id, title, lessons }) =>
                    subsection({ id, title, topics: lessons }),
                  ),
                )
              : section({ id: part.id, title: part.title, topics: part.lessons }),
          )}
          {walkthrough.length > 0 &&
            section(
              {
                id: "walkthrough",
                title: "Product Walkthrough",
                topics: walkthrough.flatMap(lessonsOf),
              },
              walkthrough.map((c) =>
                subsection({ id: c.id, title: c.title, topics: lessonsOf(c) }),
              ),
            )}
          {assessment
            .flatMap((c) => c.modules)
            .map(({ id, title, lessons }) => section({ id, title, topics: lessons }))}
        </ol>
      </nav>
      {roll && <TopicsRoll list={panel} />}
    </div>
  );
}

function Tick() {
  return (
    <svg
      viewBox="0 0 20 20"
      role="img"
      aria-label="Complete"
      className="mt-px size-4.5 text-accent"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path d="m6 10.3 2.8 2.7L14 7.4" strokeWidth="2" className="stroke-white" />
    </svg>
  );
}

function Arrow({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`mt-0.5 size-4 shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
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
  );
}
