import { useCallback, useEffect, useRef, useState } from "react";
import { saveDraft, usedPlan } from "@/app/(app)/admin/actions";
import type { TrainingState } from "@/lib/studio/state";
import { newId, newTopic, type Draft } from "@/lib/studio/draft";

export type Saved = "saved" | "saving" | "failed" | "conflict";
type Plan = TrainingState["plans"][number];

/** Puts Claude's answer into a draft. It isn't added twice. */
function withPlan(draft: Draft, { topicId, output }: Plan): Draft {
  if (output?.for === "outline") {
    return {
      ...draft,
      summary: draft.summary || output.summary,
      sections: [
        ...draft.sections,
        ...output.sections.map(({ title, topics }) => ({
          id: newId(),
          title,
          topics: topics.map((t) => ({ ...newTopic(t.title), brief: t.brief })),
        })),
      ].slice(0, 30),
    };
  }
  if (output?.for !== "topic") return draft;
  return {
    ...draft,
    sections: draft.sections.map((section) => ({
      ...section,
      topics: section.topics.map((topic) =>
        topic.id !== topicId || topic.steps.some((s) => s.id === output.steps[0]?.id)
          ? topic
          : {
              ...topic,
              summary: topic.summary || output.summary,
              steps: [...topic.steps, ...output.steps].slice(0, 40),
              check: [...topic.check, ...output.check].slice(0, 20),
              passMark:
                topic.passMark ??
                (output.steps.filter((s) => s.type === "question").length > 5 ? 80 : null),
            },
      ),
    })),
  };
}

/**
 * The draft of a training. It saves itself a moment after the last change, and asks how far the videos are while
 * something is being made.
 */
export function useTraining(
  id: string,
  first: { draft: Draft; version: number; state: TrainingState },
) {
  const [draft, setDraft] = useState(first.draft);
  const [state, setState] = useState(first.state);
  const [saved, setSaved] = useState<Saved>("saved");

  const latest = useRef({ draft: first.draft, version: first.version, changes: 0, stored: 0 });
  const saving = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Saves until there is nothing new. Says if everything is stored. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const now = latest.current;
    while (now.stored < now.changes) {
      saving.current ??= (async () => {
        const { changes, draft, version } = now;
        setSaved("saving");
        try {
          const next = await saveDraft(id, version, draft);
          if (next === null) return setSaved("conflict");
          now.version = next;
          now.stored = changes;
          if (now.stored === now.changes) setSaved("saved");
        } catch {
          setSaved("failed");
        }
      })();
      const before = now.stored;
      await saving.current;
      saving.current = null;
      if (now.stored === before) return false;
    }
    return true;
  }, [id]);

  const change = useCallback(
    (edit: (draft: Draft) => Draft) => {
      const now = latest.current;
      now.draft = edit(now.draft);
      now.changes++;
      setDraft(now.draft);
      setSaved("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 900);
    },
    [flush],
  );

  /** Claude's answers that are in the draft. */
  const applied = useRef(new Set<string>());
  const refresh = useRef(async () => {});
  useEffect(() => {
    refresh.current = async () => {
      const now = latest.current;
      const response = await fetch(`/api/admin/trainings/${id}?version=${now.version}`, {
        cache: "no-store",
      }).catch(() => null);
      if (!response?.ok) return;
      const next: TrainingState = await response.json();
      // Someone else has worked on it, or this page was open before.
      if (next.draft && next.version > now.version && now.stored === now.changes) {
        now.version = next.version;
        now.draft = next.draft;
        setDraft(next.draft);
      }
      if (next.version === now.version) setState(next);
      for (const plan of next.plans) {
        if (plan.state !== "ready" || applied.current.has(plan.id)) continue;
        applied.current.add(plan.id);
        change((d) => withPlan(d, plan));
        if (await flush()) await usedPlan(id, plan.id);
      }
    };
  }, [id, change, flush]);

  const busy = state.left > 0 || state.plans.some((p) => p.state !== "failed");
  // What is saved may need other videos than before.
  useEffect(() => {
    if (saved === "saved") void refresh.current();
  }, [saved]);
  useEffect(() => {
    if (!busy) return;
    const interval = setInterval(() => void refresh.current(), 2500);
    return () => clearInterval(interval);
  }, [busy]);

  // Don't lose the last second of work.
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => {
      if (latest.current.stored < latest.current.changes) event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => {
      window.removeEventListener("beforeunload", ask);
      void flush();
    };
  }, [flush]);

  const reload = useCallback(() => refresh.current(), []);
  /** After a conflict: goes on with what is stored, without the last changes here. */
  const takeTheirs = useCallback(async () => {
    latest.current.stored = latest.current.changes;
    await refresh.current();
    setSaved("saved");
  }, []);
  return { draft, change, saved, flush, state, reload, takeTheirs };
}
