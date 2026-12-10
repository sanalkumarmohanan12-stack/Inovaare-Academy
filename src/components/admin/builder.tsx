"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  askClaude,
  buildWithClaude,
  writeAnimation,
  attachHeyGenVideo,
  makeSteps,
  publishTraining,
  stopMaking,
  usedPlan,
  type PublishAnswer,
} from "@/app/(app)/admin/actions";
import type { Connections } from "@/lib/studio/connections";
import {
  ASSESSMENT,
  ASSESSMENT_ID,
  GUIDEFLOW_JOB,
  PASS_MARK,
  PRACTICE,
  PRESENTERS,
  checkView,
  newId,
  newTopic,
  secondsOf,
  groupsOf,
  hasSubsections,
  inOrder,
  stepsOf,
  topicsOf,
  unfinished,
  WALKTHROUGH,
  type Draft,
  type DraftAssessment,
  type DraftQuestion,
  type DraftSection,
  type DraftTopic,
  type Presenter,
} from "@/lib/studio/draft";
import { sceneFromScript } from "@/lib/studio/scene";
import type { TrainingState } from "@/lib/studio/state";
import tree from "../topics.module.css";
import { AssessmentPanel, CertificatePanel, countOf, PracticePanel } from "./assessment-panels";
import { AutopilotPanel } from "./autopilot-panel";
import { PROMPT_TEMPLATE } from "./build-with-claude";
import { GuideflowImport } from "./guideflow-import";
import { TopicEditor } from "./topic-editor";
import { Dialog, Field, Glyph, IconButton, moved } from "./ui";
import { useTraining, type Saved } from "./use-training";

type Props = {
  id: string;
  slug: string;
  name: string;
  first: { draft: Draft; version: number; state: TrainingState };
  connections: Connections;
  /** Learners can see it. */
  live: boolean;
  publishedVersion: number | null;
  /** Who signs the certificate, and the signature. */
  certificate: { signer: string | null; signerTitle: string | null; signature: string | null };
};

/** Where the editor shows the certificate. */
const CERTIFICATE = "certificate";

const SAVED: Record<Saved, string> = {
  saved: "All changes saved",
  saving: "Saving…",
  failed: "Not saved",
  conflict: "Not saved",
};

const FAILED = "That didn't work. Check your connection, and try again.";

/** Where an author puts a training together: its topics on the left, and the chosen one on the right. */
export function Builder(props: Props) {
  const { id, slug, name, first, connections, live, publishedVersion } = props;
  const router = useRouter();
  const { draft, change, saved, flush, state, reload, takeTheirs } = useTraining(id, first);
  const topics = topicsOf(draft);

  const [view, setView] = useState<string | null>(topics[0]?.id ?? null);
  const [open, setOpen] = useState<string | null>(null);
  /** The section, subsection or topic whose name is to be written next. */
  const [naming, setNaming] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"publish" | "settings" | null>(null);
  const [pay, setPay] = useState<{ ids: string[] | null; text: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ text: string; draft: Draft } | null>(null);
  /** Subsections that were opened or closed by hand. */
  const [opened, setOpened] = useState<Record<string, boolean>>({});

  const practice = draft.sections.find((s) => view === checkView(s.id));
  const special = practice || view === ASSESSMENT_ID || view === CERTIFICATE;
  const topic = special ? undefined : (topics.find((t) => t.id === view) ?? topics[0]);
  /** What the Preview button opens: what is on screen, if learners would see it. */
  const previewed = practice?.practice?.length
    ? `${practice.id}-check`
    : view === ASSESSMENT_ID && draft.assessment?.questions.length
      ? ASSESSMENT_ID
      : (topic ?? topics[0])?.id;

  const edit = (how: (draft: Draft) => Draft) => {
    setUndo(null);
    change(how);
  };
  /** Deletes something, which can be taken back until the next change. */
  const remove = (text: string, how: (draft: Draft) => Draft) => {
    setUndo({ text, draft });
    change(how);
  };
  const editPractice =
    (sectionId: string, how: (questions: DraftQuestion[]) => DraftQuestion[]) => (d: Draft) => ({
      ...d,
      sections: d.sections.map((s) =>
        s.id === sectionId ? { ...s, practice: how(s.practice ?? []) } : s,
      ),
    });
  const editAssessment = (how: (assessment: DraftAssessment) => DraftAssessment) => (d: Draft) => ({
    ...d,
    assessment: how(d.assessment ?? { passMark: PASS_MARK, questions: [] }),
  });
  const editTopic = (topicId: string, how: (topic: DraftTopic) => DraftTopic) => (d: Draft) => ({
    ...d,
    sections: d.sections.map((s) => ({
      ...s,
      topics: s.topics.map((t) => (t.id === topicId ? how(t) : t)),
    })),
  });

  function show(topicId: string, stepId: string | null = null) {
    setView(topicId);
    setOpen(stepId);
  }

  /** A section of the introduction, or a subsection of the Product Walkthrough. */
  function addSection(walkthrough = false) {
    const topic = newTopic("");
    const section: DraftSection = {
      id: newId(),
      title: "",
      ...(walkthrough && { walkthrough }),
      topics: [topic],
    };
    // Sections come before the walkthrough, as learners see them.
    edit((d) => ({
      ...d,
      sections: walkthrough
        ? [...inOrder(d.sections), section]
        : [
            ...inOrder(d.sections).filter((s) => !s.walkthrough),
            section,
            ...d.sections.filter((s) => s.walkthrough),
          ],
    }));
    if (walkthrough) setOpened((o) => ({ ...o, [section.id]: true }));
    show(topic.id);
    setNaming(section.id);
  }

  /** Swaps a section with the one before it of the same kind. */
  function moveUp(sectionId: string) {
    edit((d) => {
      const list = inOrder(d.sections);
      const at = list.findIndex((s) => s.id === sectionId);
      if (at < 1 || !!list[at - 1].walkthrough !== !!list[at].walkthrough) return d;
      [list[at - 1], list[at]] = [list[at], list[at - 1]];
      return { ...d, sections: list };
    });
  }

  /** A topic after `after`, in its subsection, or at the end of the section. */
  function addTopic(sectionId: string, after?: DraftTopic) {
    const last = after ?? draft.sections.find((s) => s.id === sectionId)?.topics.at(-1);
    const topic = { ...newTopic(""), ...(last?.module && { module: last.module }) };
    edit((d) => ({
      ...d,
      sections: d.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const at = last ? s.topics.findIndex((t) => t.id === last.id) : -1;
        const topics = [...s.topics];
        topics.splice(at === -1 ? topics.length : at + 1, 0, topic);
        return { ...s, topics };
      }),
    }));
    show(topic.id);
    setNaming(topic.id);
  }

  /**
   * A subsection at the end of a section, with a first topic. The topics that a section has before its first subsection
   * become one, as a section's topics are either all in subsections or none are.
   */
  function addSubsection(section: DraftSection) {
    const count = hasSubsections(section)
      ? groupsOf({ ...section, practice: undefined }).length
      : 0;
    const empty = (t: DraftTopic) => !t.title.trim() && t.steps.length === 0;
    // A new section's empty topic becomes the first subsection's.
    const reuse = count === 0 && section.topics.length > 0 && section.topics.every(empty);
    const before = count === 0 && !reuse && section.topics.length > 0 ? 1 : 0;
    const name = `Subsection ${count + before + 1}`;
    const topic = reuse
      ? { ...section.topics[0], module: name }
      : { ...newTopic(""), module: name };
    edit((d) => ({
      ...d,
      sections: d.sections.map((s) => {
        if (s.id !== section.id) return s;
        if (reuse) return { ...s, topics: s.topics.map((t) => ({ ...t, module: name })) };
        const topics = before
          ? s.topics.map((t) => ({ ...t, module: t.module?.trim() || "Subsection 1" }))
          : s.topics;
        return { ...s, topics: [...topics, topic] };
      }),
    }));
    show(topic.id);
    setNaming(`sub:${topic.id}`);
  }

  /** Renames the subsection that the topics make up. */
  function renameSubsection(ids: string[], name: string) {
    edit((d) => ({
      ...d,
      sections: d.sections.map((s) => ({
        ...s,
        topics: s.topics.map((t) => (ids.includes(t.id) ? { ...t, module: name } : t)),
      })),
    }));
  }

  function deleteTopic({ id: topicId, title }: DraftTopic) {
    if (topicId === topic?.id) {
      // Stay close to where it was.
      const { topics: near } = draft.sections.find((s) => s.topics.some((t) => t.id === topicId))!;
      const at = near.findIndex((t) => t.id === topicId);
      const next = near[at + 1] ?? near[at - 1];
      if (next) show(next.id);
    }
    remove(title ? `"${title}" deleted` : "Topic deleted", (d) => ({
      ...d,
      sections: d.sections.map((s) => ({
        ...s,
        topics: s.topics.filter((t) => t.id !== topicId),
      })),
    }));
  }

  /** Asks first if it costs money. `null` is everything that is missing. */
  function make(ids: string[] | null) {
    const steps = stepsOf(draft).filter(
      (s) =>
        (!ids || ids.includes(s.id)) &&
        !unfinished(s) &&
        s.type !== "video" &&
        state.steps[s.id]?.state !== "ready",
    );
    const films = steps.filter((s) => s.type === "instructor");
    const voices = draft.presenter === "sanal" ? steps.filter((s) => s.type !== "instructor") : [];
    if (films.length + voices.length === 0) return void start(ids);
    const length = (list: typeof steps) => {
      const seconds = list.reduce(
        (sum, s) => sum + secondsOf(s.script) + (s.type === "question" ? secondsOf(s.because) : 0),
        0,
      );
      return seconds < 90 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
    };
    const parts = [
      films.length > 0 && `about ${length(films)} of video with Sanal`,
      voices.length > 0 && `about ${length(voices)} of Sanal's voice`,
    ].filter(Boolean);
    setPay({ ids, text: parts.join(" and ") });
  }

  async function start(ids: string[] | null) {
    setPay(null);
    setMessage(null);
    if (!connections.claude) {
      // Without Claude the pictures come from the words. They go into the draft, so that the author can change them.
      const bare = stepsOf(draft).some(
        (s) => s.type === "animation" && !s.scene && !unfinished(s) && (!ids || ids.includes(s.id)),
      );
      if (bare) {
        const { host } = PRESENTERS[draft.presenter];
        edit((d) => ({
          ...d,
          sections: d.sections.map((section) => ({
            ...section,
            topics: section.topics.map((t) => ({
              ...t,
              steps: t.steps.map((s) =>
                s.type === "animation" && !s.scene && !unfinished(s) && (!ids || ids.includes(s.id))
                  ? { ...s, scene: sceneFromScript(s.script, host) }
                  : s,
              ),
            })),
          })),
        }));
      }
    }
    try {
      if (!(await flush())) return;
      setMessage((await makeSteps(id, ids)).problem);
      await reload();
    } catch {
      setMessage(FAILED);
    }
  }

  async function ask(topicId: string | null, about: string) {
    if (!(await flush())) return FAILED;
    const problem = await askClaude(id, topicId, about);
    await reload();
    return problem;
  }

  const dismiss = (planId: string) => void usedPlan(id, planId).then(reload);

  const current = live && publishedVersion === state.version && saved === "saved";

  /** How far a topic is. An empty one can be deleted right there. */
  const mark = (t: DraftTopic) =>
    t.steps.length > 0 ? (
      <TopicMark topic={t} state={state} />
    ) : (
      <IconButton
        name="trash"
        danger
        label={`Delete empty topic${t.title ? `: ${t.title}` : ""}`}
        onClick={() => deleteTopic(t)}
      />
    );

  const sections = draft.sections.filter((s) => !s.walkthrough);
  const walkthrough = draft.sections.filter((s) => s.walkthrough);

  /**
   * Where the attachment area for a Guideflow export is when there are no walkthrough subsections yet: in a section that
   * the author named "Product Walkthrough" by hand, if there is one, as that is where they look for it.
   */
  const namedWalkthrough =
    walkthrough.length === 0
      ? sections.find((s) => s.title.trim().toLowerCase() === WALKTHROUGH.toLowerCase())
      : undefined;

  /** A subsection of the Product Walkthrough from a Guideflow export. */
  const guideflow = (
    <GuideflowImport
      trainingId={id}
      claude={connections.claude}
      freeVoice={draft.presenter === "ava"}
      plan={state.plans.find((p) => p.topicId === GUIDEFLOW_JOB)}
      save={flush}
      refresh={reload}
      onDismiss={dismiss}
    />
  );

  /** The name of a section or subsection, to write in place. */
  const nameOf = (section: DraftSection) => {
    const what = section.walkthrough ? "subsection" : "section";
    return (
      <input
        ref={focusOn(section.id)}
        onKeyDown={(event) => {
          // Enter goes on to the first topic.
          if (event.key !== "Enter" || !section.title.trim()) return;
          if (!section.topics[0]) return addTopic(section.id);
          show(section.topics[0].id);
          setNaming(section.topics[0].id);
        }}
        aria-label={`Name of the ${what}`}
        placeholder={`Name of the ${what}`}
        maxLength={80}
        value={section.title}
        onChange={(event) =>
          edit((d) => ({
            ...d,
            sections: d.sections.map((s) =>
              s.id === section.id ? { ...s, title: event.target.value } : s,
            ),
          }))
        }
        className={`min-w-0 flex-1 rounded-lg bg-transparent py-2.5 placeholder:text-muted focus:bg-surface ${
          section.walkthrough ? "px-1 font-semibold" : "px-2.5 text-[0.9375rem] font-bold"
        }`}
      />
    );
  };

  const deleteSection = (section: DraftSection) => (
    <IconButton
      name="trash"
      danger
      label={`Delete ${section.walkthrough ? "subsection" : "section"}`}
      onClick={() =>
        remove(`"${section.title || "No name"}" deleted`, (d) => ({
          ...d,
          sections: d.sections.filter((s) => s.id !== section.id),
        }))
      }
    />
  );

  const addButton = (text: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-accent hover:bg-brand-soft"
    >
      <Glyph name="plus" className="size-4" />
      {text}
    </button>
  );

  /** A subsection of a section of the introduction, with its topics. */
  const subsectionOf = (section: DraftSection, group: { topics: DraftTopic[] }) => {
    const [first] = group.topics;
    const ids = group.topics.map((t) => t.id);
    const steps = group.topics.reduce((n, t) => n + t.steps.length, 0);
    const name = first.module ?? "";
    const key = `sub:${first.id}`;
    // Closed, unless the topic on screen is in it, so that a long section takes a few rows.
    const open = opened[key] ?? ids.includes(topic?.id ?? "");
    return (
      <li key={key}>
        <div className={`${tree.subsection} flex items-center gap-1 rounded-lg pr-1`}>
          <Opener
            open={open}
            label={`${open ? "Close" : "Open"} ${name || "subsection"}`}
            onClick={() => setOpened({ ...opened, [key]: !open })}
          />
          <input
            ref={focusOn(`sub:${first.id}`)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !name.trim()) return;
              show(first.id);
              setNaming(first.id);
            }}
            aria-label="Name of the subsection"
            placeholder="Name of the subsection"
            maxLength={80}
            value={name}
            onChange={(event) => renameSubsection(ids, event.target.value)}
            className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-2 font-semibold placeholder:font-normal placeholder:text-muted focus:bg-surface"
          />
          <span className="shrink-0 pr-1 text-[0.8125rem] text-muted tabular-nums">
            {ids.length}
          </span>
          <IconButton
            name="trash"
            danger
            label={`Delete subsection${name ? `: ${name}` : ""}`}
            onClick={() => {
              if (ids.includes(topic?.id ?? "")) {
                const rest = section.topics.filter((t) => !ids.includes(t.id));
                if (rest[0]) show(rest[0].id);
              }
              const what = steps
                ? `"${name || "No name"}" and its ${ids.length} topics`
                : `"${name || "No name"}"`;
              remove(`${what} deleted`, (d) => ({
                ...d,
                sections: d.sections.map((s) => ({
                  ...s,
                  topics: s.topics.filter((t) => !ids.includes(t.id)),
                })),
              }));
            }}
          />
        </div>
        {open && (
          <ol className={tree.branch}>
            {group.topics.map((t) => (
              <li key={t.id}>{topicRow(section, t)}</li>
            ))}
            <li>{addButton("Add a topic", () => addTopic(section.id, group.topics.at(-1)))}</li>
          </ol>
        )}
      </li>
    );
  };

  /**
   * The topics of a section, or its subsections with theirs. In a walkthrough subsection, each group of topics has its
   * name above it.
   */
  const topicList = (section: DraftSection) => {
    // The knowledge check has its own row below the topics.
    const nested = hasSubsections(section);
    const groups =
      section.walkthrough || nested
        ? groupsOf({ ...section, practice: undefined })
        : [{ id: section.id, title: "", topics: section.topics }];
    const named = groups.length > 1 || groups.some((g) => g.title !== section.title.trim());
    return (
      <ol className={tree.branch}>
        {nested
          ? groups.map((group) => subsectionOf(section, group))
          : groups.flatMap((group) =>
              group.topics.map((t, n) => (
                <li key={t.id}>
                  {section.walkthrough && named && n === 0 && (
                    <p className="px-2 pt-1.5 text-[0.75rem] font-semibold tracking-wide text-muted uppercase">
                      {group.title}
                    </p>
                  )}
                  {topicRow(section, t)}
                </li>
              )),
            )}
        {!nested && <li>{addButton("Add a topic", () => addTopic(section.id))}</li>}
        {!section.walkthrough && (
          <li>{addButton("Add a subsection", () => addSubsection(section))}</li>
        )}
        {section === namedWalkthrough && <li>{guideflow}</li>}
        <li>
          {extraRow({
            id: checkView(section.id),
            glyph: "check",
            title: PRACTICE,
            ...countOf(section.practice),
          })}
        </li>
      </ol>
    );
  };

  /** A knowledge check, the final assessment or the certificate, in the tree. */
  const extraRow = (row: {
    id: string;
    glyph: "check" | "award";
    title: string;
    all?: number;
    open?: number;
  }) => (
    <button
      type="button"
      aria-current={view === row.id ? "true" : undefined}
      onClick={() => show(row.id)}
      className={`${tree.topic} flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left leading-snug`}
    >
      <Glyph name={row.glyph} className="size-4.5 shrink-0 text-accent" />
      <span className="min-w-0 flex-1 aria-[current]:font-semibold">{row.title}</span>
      {row.all !== undefined && (
        <span
          className={`shrink-0 text-[0.8125rem] tabular-nums ${row.open ? "font-semibold text-danger" : "text-muted"}`}
        >
          {row.all === 0
            ? "None"
            : row.open
              ? `${row.open} to finish`
              : `${row.all} ${row.all === 1 ? "question" : "questions"}`}
        </span>
      )}
    </button>
  );

  const topicRow = (section: DraftSection, t: DraftTopic) =>
    t.id === topic?.id ? (
      <div aria-current="true" className={`${tree.topic} flex items-center gap-2 rounded-lg pr-1`}>
        <input
          ref={focusOn(t.id)}
          aria-label="Name of the topic"
          placeholder="Name of the topic"
          maxLength={80}
          value={t.title}
          onChange={(event) => edit(editTopic(t.id, (o) => ({ ...o, title: event.target.value })))}
          // Enter adds the next one.
          onKeyDown={(event) => {
            if (event.key === "Enter" && t.title.trim()) addTopic(section.id, t);
          }}
          className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-2 font-semibold placeholder:font-normal placeholder:text-muted focus:bg-surface"
        />
        {mark(t)}
      </div>
    ) : (
      <div className={`${tree.topic} flex items-center gap-2 rounded-lg pr-1`}>
        <button
          type="button"
          onClick={() => {
            show(t.id);
            setNaming(t.id);
          }}
          className="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-2 text-left leading-snug"
        >
          {t.title || <span className="text-muted">No name yet</span>}
        </button>
        {mark(t)}
      </div>
    );

  /** Puts the cursor into the name that is to be written next. */
  const focusOn = (itemId: string) => (input: HTMLInputElement | null) => {
    if (input && naming === itemId) {
      input.focus();
      setNaming(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 sm:px-5">
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent"
        >
          <Glyph name="back" className="size-4.5" />
          All trainings
        </Link>
        <h1 className="min-w-0 truncate text-xl font-bold">{name}</h1>
        <span
          className={`rounded-full px-3 py-0.5 text-sm font-semibold ${live ? "bg-[#e0f4e8] text-[#17613a]" : "bg-line text-ink"}`}
        >
          {!live ? "Draft" : current ? "Live" : "Live, with new changes"}
        </span>
        <p role="status" className="text-sm text-muted sm:ml-auto">
          {state.left > 0 && (
            <>
              <strong className="text-accent">Making {state.left}…</strong>{" "}
              <button
                type="button"
                className="cursor-pointer font-semibold underline"
                onClick={() => void stopMaking(id).then(reload)}
              >
                Stop
              </button>{" "}
              ·{" "}
            </>
          )}
          {SAVED[saved]}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-quiet" onClick={() => setDialog("settings")}>
            Settings
          </button>
          <button
            type="button"
            className="btn-quiet gap-2"
            disabled={!previewed}
            onClick={async () => {
              if (await flush()) router.push(`/admin/${slug}/preview/${previewed}`);
            }}
          >
            <Glyph name="eye" />
            Preview
          </button>
          <button type="button" className="btn" onClick={() => setDialog("publish")}>
            Publish
          </button>
        </div>
      </div>

      {(saved === "conflict" || saved === "failed" || message) && (
        <div
          role="alert"
          className="mx-4 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#ff8a85]/40 bg-[#ff8a85]/12 px-4 py-2 sm:mx-5"
        >
          <p className="mr-auto">
            {saved === "conflict"
              ? "Someone else has changed this training while you worked on it. Your last change wasn't saved."
              : saved === "failed"
                ? "Your last change isn't saved. Check your connection."
                : message}
          </p>
          {saved === "conflict" ? (
            <button type="button" className="btn-quiet" onClick={() => void takeTheirs()}>
              Load their version
            </button>
          ) : saved === "failed" ? (
            <button type="button" className="btn-quiet" onClick={() => void flush()}>
              Save again
            </button>
          ) : (
            <IconButton name="close" label="Close" onClick={() => setMessage(null)} />
          )}
        </div>
      )}

      {state.autopilot && (
        <AutopilotPanel
          id={id}
          autopilot={state.autopilot}
          onChange={reload}
          onShow={(topicId) => show(topicId)}
        />
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {draft.sections.length > 0 && (
          <nav
            aria-label="Sections and topics"
            className={`${tree.panel} ${tree.scrolls} night shrink-0 overflow-y-auto px-2 pt-3 pb-5 max-lg:mt-3 max-lg:max-h-[45dvh] lg:w-84 [&_:focus-visible]:-outline-offset-2`}
          >
            <ol className="space-y-4 text-sm">
              {sections.map((section, i) => (
                <li key={section.id}>
                  <div className={`${tree.section} flex items-center rounded-lg pr-1`}>
                    {nameOf(section)}
                    {i > 0 && (
                      <IconButton
                        name="up"
                        label="Move section up"
                        onClick={() => moveUp(section.id)}
                      />
                    )}
                    {deleteSection(section)}
                  </div>
                  {topicList(section)}
                </li>
              ))}
              {walkthrough.length > 0 && (
                <li>
                  <h3
                    className={`${tree.section} flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-[0.9375rem] font-bold`}
                  >
                    <span className="min-w-0 flex-1">{WALKTHROUGH}</span>
                    <span className="text-[0.8125rem] font-normal text-muted">
                      {walkthrough.length} {walkthrough.length === 1 ? "subsection" : "subsections"}
                    </span>
                  </h3>
                  <ol className={tree.branch}>
                    {walkthrough.map((section, i) => {
                      const open =
                        opened[section.id] ?? section.topics.some((t) => t.id === topic?.id);
                      return (
                        <li key={section.id}>
                          <div className={`${tree.subsection} flex items-center rounded-lg pr-1`}>
                            <Opener
                              open={open}
                              label={`${open ? "Close" : "Open"} ${section.title || "subsection"}`}
                              onClick={() => setOpened({ ...opened, [section.id]: !open })}
                            />
                            {nameOf(section)}
                            <span className="shrink-0 pr-1 text-[0.8125rem] text-muted tabular-nums">
                              {section.topics.length}
                            </span>
                            {i > 0 && (
                              <IconButton
                                name="up"
                                label="Move subsection up"
                                onClick={() => moveUp(section.id)}
                              />
                            )}
                            {deleteSection(section)}
                          </div>
                          {open && topicList(section)}
                        </li>
                      );
                    })}
                    <li>
                      <button
                        type="button"
                        onClick={() => addSection(true)}
                        className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-accent hover:bg-brand-soft"
                      >
                        <Glyph name="plus" className="size-4" />
                        Add a subsection
                      </button>
                    </li>
                    <li>{guideflow}</li>
                  </ol>
                </li>
              )}
            </ol>
            <button
              type="button"
              onClick={() => addSection()}
              className="btn-quiet mt-4 w-full gap-1.5"
            >
              <Glyph name="plus" className="size-4.5" />
              Add a section
            </button>
            {walkthrough.length === 0 && (
              <button
                type="button"
                onClick={() => addSection(true)}
                className="btn-quiet mt-2 w-full gap-1.5"
              >
                <Glyph name="plus" className="size-4.5" />
                Add a {WALKTHROUGH}
              </button>
            )}
            {walkthrough.length === 0 && !namedWalkthrough && (
              <div className="mt-1">{guideflow}</div>
            )}
            <div className="mt-5 space-y-1 border-t border-line pt-4 text-sm">
              {extraRow({
                id: ASSESSMENT_ID,
                glyph: "check",
                title: ASSESSMENT,
                ...countOf(draft.assessment?.questions),
              })}
              {extraRow({ id: CERTIFICATE, glyph: "award", title: "Certificate" })}
            </div>
          </nav>
        )}

        <div className="min-w-0 flex-1 overflow-y-auto px-4 pt-4 pb-16 sm:px-6">
          {practice ? (
            <PracticePanel
              key={practice.id}
              section={practice}
              open={open}
              onOpen={setOpen}
              onChange={(how) => edit(editPractice(practice.id, how))}
              onDelete={(questionId) =>
                remove(
                  "Question deleted",
                  editPractice(practice.id, (all) => all.filter((q) => q.id !== questionId)),
                )
              }
            />
          ) : view === ASSESSMENT_ID ? (
            <AssessmentPanel
              slug={slug}
              assessment={draft.assessment}
              status={!live ? "draft" : current ? "live" : "changed"}
              open={open}
              onOpen={setOpen}
              onChange={(how) => edit(editAssessment(how))}
              onDelete={(questionId) =>
                remove(
                  "Question deleted",
                  editAssessment((a) => ({
                    ...a,
                    questions: a.questions.filter((q) => q.id !== questionId),
                  })),
                )
              }
              onPublish={() => setDialog("publish")}
            />
          ) : view === CERTIFICATE ? (
            <CertificatePanel
              trainingId={id}
              name={name}
              first={props.certificate}
              assessed={(draft.assessment?.questions.length ?? 0) > 0}
              onAssessment={() => show(ASSESSMENT_ID)}
            />
          ) : topic ? (
            <TopicEditor
              key={topic.id}
              trainingId={id}
              save={flush}
              refresh={reload}
              draft={draft}
              topic={topic}
              state={state}
              connections={connections}
              open={open}
              onOpen={setOpen}
              onChange={(how) => edit(editTopic(topic.id, how))}
              onDeleteStep={(stepId) =>
                remove(
                  "Step deleted",
                  editTopic(topic.id, (t) => ({
                    ...t,
                    steps: t.steps.filter((s) => s.id !== stepId),
                  })),
                )
              }
              onMove={(by) =>
                edit((d) => ({
                  ...d,
                  sections: d.sections.map((s) => {
                    const at = s.topics.findIndex((t) => t.id === topic.id);
                    return at === -1 ? s : { ...s, topics: moved(s.topics, at, by) };
                  }),
                }))
              }
              onSection={(sectionId) =>
                edit((d) => ({
                  ...d,
                  sections: d.sections.map((s) => {
                    const rest = s.topics.filter((t) => t.id !== topic.id);
                    return { ...s, topics: s.id === sectionId ? [...rest, topic] : rest };
                  }),
                }))
              }
              onDelete={() => deleteTopic(topic)}
              onMake={make}
              onAsk={(about) => ask(topic.id, about)}
              onWrite={(prompt) => writeAnimation(id, prompt)}
              onConnect={async (stepId, link) => {
                await flush();
                const problem = await attachHeyGenVideo(id, stepId, link);
                if (!problem) await reload();
                return problem;
              }}
              onDismiss={dismiss}
            />
          ) : draft.sections.length > 0 ? (
            <p className="text-muted">Add a topic to a section on the left.</p>
          ) : (
            <Start
              name={name}
              claude={connections.claude}
              plan={state.plans.find((p) => p.topicId === null)}
              onAsk={(about) => ask(null, about)}
              onBuild={async (about, videos) => {
                if (!(await flush())) return FAILED;
                const problem = await buildWithClaude(id, about, videos);
                await reload();
                return problem;
              }}
              freeVideos={draft.presenter === "ava"}
              building={state.autopilot !== null && state.autopilot.stage !== "done"}
              onDismiss={dismiss}
              // Not `onHand={addSection}`: the click would arrive as `walkthrough`, and no save would work.
              onHand={() => addSection()}
              attach={guideflow}
            />
          )}
        </div>
      </div>

      {undo && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-night px-5 py-2.5 text-white shadow-xl"
        >
          {undo.text}
          <button
            type="button"
            className="min-h-9 cursor-pointer font-bold text-glow"
            onClick={() => edit(() => undo.draft)}
          >
            Undo
          </button>
        </div>
      )}

      {pay && (
        <Dialog title="Use HeyGen credit?" onClose={() => setPay(null)}>
          <p>
            This makes {pay.text}. HeyGen takes it from your API balance.
            {" Check the words first, because every change costs again."}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" className="btn" onClick={() => void start(pay.ids)}>
              Make it
            </button>
            <button type="button" className="btn-quiet" onClick={() => setPay(null)}>
              Not now
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "publish" && (
        <PublishDialog
          id={id}
          slug={slug}
          name={name}
          draft={draft}
          state={state}
          live={live}
          flush={flush}
          reload={reload}
          onMake={() => {
            setDialog(null);
            make(null);
          }}
          onShow={(topicId, stepId) => {
            setDialog(null);
            show(topicId, stepId);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "settings" && (
        <Settings
          draft={draft}
          connections={connections}
          onChange={edit}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/** How far a topic is. */
/** The arrow that opens and closes a subsection. */
function Opener({ open, label, onClick }: { open: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      onClick={onClick}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className={`size-4 transition-transform ${open ? "rotate-90" : ""}`}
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
    </button>
  );
}

function TopicMark({ topic, state }: { topic: DraftTopic; state: TrainingState }) {
  const done = topic.steps.filter((s) => !unfinished(s) && state.steps[s.id]?.state === "ready");
  if (done.length === topic.steps.length) {
    return (
      <span role="img" aria-label="Done" className="pr-2 text-[#6fe0a0]">
        ✓
      </span>
    );
  }
  return (
    <span className="pr-2 text-[0.8125rem] leading-5 font-normal text-muted tabular-nums">
      {done.length}/{topic.steps.length}
    </span>
  );
}

type StartProps = {
  name: string;
  claude: boolean;
  plan: TrainingState["plans"][number] | undefined;
  onAsk: (about: string) => Promise<string | null>;
  /** Claude builds all of it: the topics, the final assessment and, if wanted, the videos. */
  onBuild: (about: string, videos: boolean) => Promise<string | null>;
  freeVideos: boolean;
  /** The autopilot is at work, or stopped with something to show. */
  building: boolean;
  onDismiss: (planId: string) => void;
  onHand: () => void;
  /** The attachment area for a Guideflow walkthrough. */
  attach: React.ReactNode;
};

/** The first thing in a new training. */
function Start(props: StartProps) {
  const { name, claude, plan, onAsk, onBuild, freeVideos, building, onDismiss, onHand, attach } =
    props;
  const [about, setAbout] = useState("");
  const [videos, setVideos] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || building || (plan !== undefined && plan.state !== "failed");
  return (
    <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-line bg-surface p-6 shadow-[0_4px_14px_rgb(13_23_48/0.08)] sm:p-8">
      <h2 className="text-2xl font-bold">Let&apos;s build &ldquo;{name}&rdquo;</h2>
      {claude ? (
        <>
          <Field
            className="mt-4"
            label="Master prompt: what is this training about, and who is it for?"
            hint="Topics, audience, tone, length, and the policy or manual it is based on. Claude can suggest the topics for you to change, or build the whole training."
            lines={8}
            max={60_000}
            value={about}
            onChange={setAbout}
          />
          {!about.trim() && (
            <button
              type="button"
              className="mt-1 cursor-pointer text-sm font-semibold text-accent hover:underline"
              onClick={() => setAbout(PROMPT_TEMPLATE)}
            >
              Start from a template
            </button>
          )}
          {freeVideos ? (
            <label className="mt-3 flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-4.5 accent-brand"
                checked={videos}
                onChange={(event) => setVideos(event.target.checked)}
              />
              <span>
                When Claude builds the whole training, also make the animated videos
                <span className="block text-sm text-muted">Free: Ava&apos;s voice.</span>
              </span>
            </label>
          ) : null}
          {(error ?? plan?.error) && (
            <p role="alert" className="mt-3 font-semibold text-danger">
              {error ?? plan?.error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn gap-2"
              disabled={busy || about.trim().length < 20}
              onClick={async () => {
                setSending(true);
                setError(null);
                setError(await onBuild(about, freeVideos && videos).catch(() => FAILED));
                setSending(false);
              }}
            >
              <Glyph name="spark" />
              {busy ? "Claude is working…" : "Build the whole training"}
            </button>
            <button
              type="button"
              className="btn-quiet"
              disabled={busy || about.trim().length < 10}
              onClick={async () => {
                setSending(true);
                setError(null);
                if (plan) onDismiss(plan.id);
                setError(await onAsk(about).catch(() => FAILED));
                setSending(false);
              }}
            >
              Only suggest the topics
            </button>
            <button type="button" className="btn-quiet" disabled={busy} onClick={onHand}>
              Start by hand
            </button>
          </div>
        </>
      ) : (
        <>
          <ol className="mt-4 space-y-2.5">
            {[
              "Add sections and topics, like the ones in the HIPAA training.",
              "Fill each topic with animated videos, screenshots, your own videos and questions.",
              "Look at the preview, and publish it when you are happy.",
            ].map((text, i) => (
              <li key={text} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-accent">
                  {i + 1}
                </span>
                {text}
              </li>
            ))}
          </ol>
          <button type="button" className="btn mt-6" onClick={onHand}>
            Add the first section
          </button>
          <p className="mt-4 text-sm text-muted">
            When Claude is connected, it can suggest the topics and write them for you.
          </p>
        </>
      )}
      <div className="mt-7 border-t border-line pt-5">
        <h3 className="font-bold">Or start from a product walkthrough</h3>
        <p className="mt-1 text-sm text-muted">
          A walkthrough recorded with Guideflow becomes a subsection of the {WALKTHROUGH}.
        </p>
        <div className="mt-2 max-w-sm">{attach}</div>
      </div>
    </div>
  );
}

type PublishProps = {
  id: string;
  slug: string;
  name: string;
  draft: Draft;
  state: TrainingState;
  live: boolean;
  flush: () => Promise<boolean>;
  reload: () => Promise<void>;
  onMake: () => void;
  onShow: (topicId: string, stepId: string | null) => void;
  onClose: () => void;
};

function PublishDialog(props: PublishProps) {
  const { id, slug, name, draft, state, live, flush, reload, onMake, onShow, onClose } = props;
  const router = useRouter();
  const [answer, setAnswer] = useState<PublishAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function publish(sure: boolean) {
    setBusy(true);
    setError(null);
    try {
      if (!(await flush())) throw new Error();
      setAnswer(await publishTraining(id, sure));
      await reload();
      router.refresh();
    } catch {
      setError(FAILED);
    }
    setBusy(false);
  }

  if (answer?.state === "published") {
    return (
      <Dialog title="It's live" onClose={onClose}>
        <p>Learners see &ldquo;{name}&rdquo; in the Library now.</p>
        <div className="mt-6 flex gap-3">
          <Link href={`/products/${slug}`} className="btn">
            Open it as a learner
          </Link>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </Dialog>
    );
  }

  const problems = answer?.state === "problems" ? answer.problems : state.problems;
  if (problems.length > 0) {
    const toMake = stepsOf(draft).filter(
      (s) => !unfinished(s) && ["open", "failed"].includes(state.steps[s.id]?.state ?? "open"),
    ).length;
    return (
      <Dialog title="Almost there" onClose={onClose}>
        <p>This has to be done before learners can see it:</p>
        <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
          {problems.map(({ text, topicId, stepId }) => (
            <li key={`${stepId ?? topicId} ${text}`}>
              {topicId ? (
                <button
                  type="button"
                  onClick={() => onShow(topicId, stepId)}
                  className="w-full cursor-pointer rounded-lg px-3 py-1.5 text-left font-semibold text-accent hover:bg-brand-soft"
                >
                  {text}
                </button>
              ) : (
                <span className="block px-3 py-1.5">{text}</span>
              )}
            </li>
          ))}
        </ul>
        {toMake > 0 && (
          <button type="button" className="btn mt-5" onClick={onMake}>
            Make the {toMake} missing{" "}
            {toMake === 1 ? "video or recording" : "videos and recordings"}
          </button>
        )}
      </Dialog>
    );
  }

  const unchecked = topicsOf(draft).reduce((sum, t) => sum + t.check.length, 0);
  const lost = answer?.state === "sure" ? answer.lost : null;
  return (
    <Dialog title={lost ? "Some records would be deleted" : `Publish "${name}"?`} onClose={onClose}>
      {lost ? (
        <>
          <p>You have deleted topics that people have completed. Their records go with them:</p>
          <ul className="mt-2 list-disc pl-6">
            {lost.map(({ title, people }) => (
              <li key={title}>
                {title} ({people} {people === 1 ? "person" : "people"})
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          {live
            ? "Learners get the new version at once, and keep their progress."
            : "Everyone who can sign in sees it in the Library."}
        </p>
      )}
      {unchecked > 0 && (
        <p className="mt-3 rounded-xl bg-[#e3c878]/15 px-4 py-2">
          <strong>{unchecked} facts from Claude aren&apos;t checked yet.</strong> You find them at
          the top of the topics.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <button type="button" className="btn" disabled={busy} onClick={() => void publish(!!lost)}>
          {busy ? "Publishing…" : lost ? "Delete them and publish" : "Publish"}
        </button>
        <button type="button" className="btn-quiet" onClick={onClose}>
          Not yet
        </button>
      </div>
    </Dialog>
  );
}

type SettingsProps = {
  draft: Draft;
  connections: Connections;
  onChange: (edit: (draft: Draft) => Draft) => void;
  onClose: () => void;
};

/** With another voice, the cartoon presenter changes too. */
function withPresenter(draft: Draft, presenter: Presenter): Draft {
  const old = PRESENTERS[draft.presenter].host;
  const { host } = PRESENTERS[presenter];
  return {
    ...draft,
    presenter,
    sections: draft.sections.map((section) => ({
      ...section,
      topics: section.topics.map((topic) => ({
        ...topic,
        steps: topic.steps.map((step) => {
          if (step.type !== "animation" || !step.scene) return step;
          let { scene } = step;
          if (scene.look === "opening" && host !== "ava") {
            const title = scene.text.slice(0, 60);
            scene = {
              look: "presenter",
              who: host,
              points: title ? [{ title, text: null, thing: scene.thing, cue: null }] : [],
            };
          } else if ("who" in scene && scene.who === old) scene = { ...scene, who: host };
          return { ...step, scene };
        }),
      })),
    })),
  };
}

function Settings(props: SettingsProps) {
  const { draft, connections, onChange, onClose } = props;
  return (
    <Dialog title="Settings" onClose={onClose}>
      <Field
        label="What is this training about? (one or two sentences)"
        lines={2}
        max={300}
        value={draft.summary}
        onChange={(summary) => onChange((d) => ({ ...d, summary }))}
      />
      <fieldset className="mt-5">
        <legend className="mb-1 font-semibold">Voice</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(PRESENTERS) as Presenter[]).map((presenter) => {
            const off = presenter === "sanal" && !connections.heygenVoice;
            return (
              <label
                key={presenter}
                className={`flex items-start gap-3 rounded-xl border-2 border-line p-3 has-checked:border-brand has-checked:bg-brand-soft ${off ? "opacity-60" : "cursor-pointer"}`}
              >
                <input
                  type="radio"
                  name="presenter"
                  className="mt-1 size-4.5 accent-brand"
                  disabled={off}
                  checked={draft.presenter === presenter}
                  onChange={() => onChange((d) => withPresenter(d, presenter))}
                />
                <span className="leading-snug">
                  <strong className="block">{PRESENTERS[presenter].name}</strong>
                  <span className="text-sm text-muted">
                    {off ? "HeyGen isn't connected yet" : PRESENTERS[presenter].text}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-1 text-sm text-muted">
          Another voice means that the videos and recordings have to be made again.
        </p>
      </fieldset>
    </Dialog>
  );
}
