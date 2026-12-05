"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  askClaude,
  writeAnimation,
  deleteTraining,
  makeSteps,
  publishTraining,
  stopMaking,
  takeOffline,
  usedPlan,
  type PublishAnswer,
} from "@/app/(app)/admin/actions";
import type { Connections } from "@/lib/studio/connections";
import {
  PRESENTERS,
  newId,
  newTopic,
  secondsOf,
  stepsOf,
  topicsOf,
  unfinished,
  type Draft,
  type DraftTopic,
  type Presenter,
} from "@/lib/studio/draft";
import { sceneFromScript } from "@/lib/studio/scene";
import type { TrainingState } from "@/lib/studio/state";
import tree from "../topics.module.css";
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
  wasPublished: boolean;
};

const SAVED: Record<Saved, string> = {
  saved: "All changes saved",
  saving: "Saving…",
  failed: "Not saved",
  conflict: "Not saved",
};

const FAILED = "That didn't work. Check your connection, and try again.";

/** Where an author puts a training together: its topics on the left, and the chosen one on the right. */
export function Builder(props: Props) {
  const { id, slug, name, first, connections, live, publishedVersion, wasPublished } = props;
  const router = useRouter();
  const { draft, change, saved, flush, state, reload, takeTheirs } = useTraining(id, first);
  const topics = topicsOf(draft);

  const [view, setView] = useState<string | null>(topics[0]?.id ?? null);
  const [open, setOpen] = useState<string | null>(null);
  /** The section or subsection whose name is to be written next. */
  const [naming, setNaming] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"publish" | "settings" | null>(null);
  const [pay, setPay] = useState<{ ids: string[] | null; text: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ text: string; draft: Draft } | null>(null);

  const topic = topics.find((t) => t.id === view) ?? topics[0];

  const edit = (how: (draft: Draft) => Draft) => {
    setUndo(null);
    change(how);
  };
  /** Deletes something, which can be taken back until the next change. */
  const remove = (text: string, how: (draft: Draft) => Draft) => {
    setUndo({ text, draft });
    change(how);
  };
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

  function addSection() {
    const topic = newTopic("");
    const section = { id: newId(), title: "", topics: [topic] };
    edit((d) => ({ ...d, sections: [...d.sections, section] }));
    show(topic.id);
    setNaming(section.id);
  }

  function addTopic(sectionId: string) {
    const topic = newTopic("");
    edit((d) => ({
      ...d,
      sections: d.sections.map((s) =>
        s.id === sectionId ? { ...s, topics: [...s.topics, topic] } : s,
      ),
    }));
    show(topic.id);
    setNaming(topic.id);
  }

  function deleteTopic({ id: topicId, title }: DraftTopic) {
    if (topicId === topic?.id) {
      // Stay close to where it was.
      const { topics: near } = draft.sections.find((s) => s.topics.some((t) => t.id === topicId))!;
      const at = near.findIndex((t) => t.id === topicId);
      const next = near[at + 1] ?? near[at - 1];
      if (next) show(next.id);
    }
    remove(title ? `"${title}" deleted` : "Subsection deleted", (d) => ({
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

  /** How far a subsection is. An empty one can be deleted right there. */
  const mark = (t: DraftTopic) =>
    t.steps.length > 0 ? (
      <TopicMark topic={t} state={state} />
    ) : (
      <IconButton
        name="trash"
        danger
        label={`Delete empty subsection${t.title ? `: ${t.title}` : ""}`}
        onClick={() => deleteTopic(t)}
      />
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
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand"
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
              <strong className="text-brand">Making {state.left}…</strong>{" "}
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
            disabled={!topic}
            onClick={async () => {
              if (await flush()) router.push(`/admin/${slug}/preview/${topic.id}`);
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
          className="mx-4 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#eab3b3] bg-[#fdf0f0] px-4 py-2 sm:mx-5"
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

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {draft.sections.length > 0 && (
          <nav
            aria-label="Subsections"
            className={`${tree.panel} shrink-0 overflow-y-auto px-2 pt-3 pb-5 max-lg:mt-3 max-lg:max-h-[45dvh] lg:w-84 [&_:focus-visible]:-outline-offset-2`}
          >
            <ol className="space-y-4 text-sm">
              {draft.sections.map((section, i) => (
                <li key={section.id}>
                  <div className={`${tree.section} flex items-center rounded-lg pr-1`}>
                    <input
                      ref={focusOn(section.id)}
                      onKeyDown={(event) => {
                        // Enter goes on to the first subsection.
                        if (event.key !== "Enter" || !section.title.trim()) return;
                        if (!section.topics[0]) return addTopic(section.id);
                        show(section.topics[0].id);
                        setNaming(section.topics[0].id);
                      }}
                      aria-label="Name of the section"
                      placeholder="Name of the section"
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
                      className="min-w-0 flex-1 rounded-lg bg-transparent px-2.5 py-2.5 text-[0.9375rem] font-bold placeholder:text-muted focus:bg-surface"
                    />
                    {i > 0 && (
                      <IconButton
                        name="up"
                        label="Move section up"
                        onClick={() => edit((d) => ({ ...d, sections: moved(d.sections, i, -1) }))}
                      />
                    )}
                    <IconButton
                      name="trash"
                      danger
                      label="Delete section"
                      onClick={() =>
                        remove(`Section "${section.title}" deleted`, (d) => ({
                          ...d,
                          sections: d.sections.filter((s) => s.id !== section.id),
                        }))
                      }
                    />
                  </div>
                  <ol className={tree.branch}>
                    {section.topics.map((t) => (
                      <li key={t.id}>
                        {t.id === topic?.id ? (
                          <div
                            aria-current="true"
                            className={`${tree.topic} flex items-center gap-2 rounded-lg pr-1`}
                          >
                            <input
                              ref={focusOn(t.id)}
                              aria-label="Name of the subsection"
                              placeholder="Name of the subsection"
                              maxLength={80}
                              value={t.title}
                              onChange={(event) =>
                                edit(editTopic(t.id, (o) => ({ ...o, title: event.target.value })))
                              }
                              // Enter adds the next one.
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && t.title.trim()) addTopic(section.id);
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
                        )}
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={() => addTopic(section.id)}
                        className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-brand hover:bg-brand-soft"
                      >
                        <Glyph name="plus" className="size-4" />
                        Add a subsection
                      </button>
                    </li>
                  </ol>
                </li>
              ))}
            </ol>
            <button type="button" onClick={addSection} className="btn-quiet mt-4 w-full gap-1.5">
              <Glyph name="plus" className="size-4.5" />
              Add a section
            </button>
          </nav>
        )}

        <div className="min-w-0 flex-1 overflow-y-auto px-4 pt-4 pb-16 sm:px-6">
          {topic ? (
            <TopicEditor
              key={topic.id}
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
              onDismiss={dismiss}
            />
          ) : draft.sections.length > 0 ? (
            <p className="text-muted">Add a subsection to a section on the left.</p>
          ) : (
            <Start
              name={name}
              claude={connections.claude}
              plan={state.plans.find((p) => p.topicId === null)}
              onAsk={(about) => ask(null, about)}
              onDismiss={dismiss}
              onHand={addSection}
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
          id={id}
          draft={draft}
          connections={connections}
          live={live}
          wasPublished={wasPublished}
          flush={flush}
          onChange={edit}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

/** How far a topic is. */
function TopicMark({ topic, state }: { topic: DraftTopic; state: TrainingState }) {
  const done = topic.steps.filter((s) => !unfinished(s) && state.steps[s.id]?.state === "ready");
  if (done.length === topic.steps.length) {
    return (
      <span role="img" aria-label="Done" className="pr-2 text-[#2c8a59]">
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
  onDismiss: (planId: string) => void;
  onHand: () => void;
};

/** The first thing in a new training. */
function Start({ name, claude, plan, onAsk, onDismiss, onHand }: StartProps) {
  const [about, setAbout] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || (plan !== undefined && plan.state !== "failed");
  return (
    <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-line bg-surface p-6 shadow-[0_4px_14px_rgb(13_23_48/0.08)] sm:p-8">
      <h2 className="text-2xl font-bold">Let&apos;s build &ldquo;{name}&rdquo;</h2>
      {claude ? (
        <>
          <Field
            className="mt-4"
            label="What is this training about, and who is it for?"
            hint="You can paste a whole policy or a manual. Claude suggests the sections and subsections, and you change what you like."
            lines={8}
            max={60_000}
            value={about}
            onChange={setAbout}
          />
          {(error ?? plan?.error) && (
            <p role="alert" className="mt-3 font-semibold text-danger">
              {error ?? plan?.error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn gap-2"
              disabled={busy || about.trim().length < 10}
              onClick={async () => {
                setSending(true);
                setError(null);
                if (plan) onDismiss(plan.id);
                setError(await onAsk(about).catch(() => FAILED));
                setSending(false);
              }}
            >
              <Glyph name="spark" />
              {busy ? "Claude is thinking…" : "Suggest the subsections"}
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
              "Add sections and subsections, like the ones in the HIPAA training.",
              "Fill each subsection with animated videos, screenshots, your own videos and questions.",
              "Look at the preview, and publish it when you are happy.",
            ].map((text, i) => (
              <li key={text} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">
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
            When Claude is connected, it can suggest the subsections and write them for you.
          </p>
        </>
      )}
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
                  className="w-full cursor-pointer rounded-lg px-3 py-1.5 text-left font-semibold text-brand hover:bg-brand-soft"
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
          <p>
            You have deleted subsections that people have completed. Their records go with them:
          </p>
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
        <p className="mt-3 rounded-xl bg-[#fff8e3] px-4 py-2">
          <strong>{unchecked} facts from Claude aren&apos;t checked yet.</strong> You find them at
          the top of the subsections.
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
  id: string;
  draft: Draft;
  connections: Connections;
  live: boolean;
  wasPublished: boolean;
  flush: () => Promise<boolean>;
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
  const { id, draft, connections, live, wasPublished, flush, onChange, onClose } = props;
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

      {(live || !wasPublished) && (
        <div className="mt-6 border-t border-line pt-4">
          <button
            type="button"
            className="min-h-11 cursor-pointer font-semibold text-danger"
            onClick={async () => {
              if (!sure) return setSure(true);
              try {
                if (live) {
                  await takeOffline(id);
                  router.refresh();
                  onClose();
                } else {
                  await flush();
                  await deleteTraining(id);
                }
              } catch (problem) {
                // The redirect after deleting isn't a problem.
                if (String((problem as { digest?: string }).digest).startsWith("NEXT_REDIRECT"))
                  throw problem;
                setError(FAILED);
              }
            }}
          >
            {live
              ? sure
                ? "Yes, hide it from learners"
                : "Take it offline"
              : sure
                ? "Yes, delete it for good"
                : "Delete this training"}
          </button>
          <p className="text-sm text-muted">
            {live
              ? "Learners can't see it any more. Their progress is kept, and you can publish it again."
              : "This can't be undone."}
          </p>
          {error && (
            <p role="alert" className="mt-1 font-semibold text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
