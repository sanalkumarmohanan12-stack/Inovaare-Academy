import { PASS_MARK, newId, newTopic, type Draft } from "./draft";
import type { PlanOutput } from "./writer";

/**
 * Puts Claude's answer into a draft, on the author's page and in the worker. It isn't added twice: steps and questions
 * that are there already are kept as they are.
 */
export function withPlan(
  draft: Draft,
  { topicId, output }: { topicId: string | null; output: PlanOutput | null },
): Draft {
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
  if (output?.for === "guideflow") {
    // The walkthrough subsections come last, as learners see them.
    if (draft.sections.some((s) => s.id === output.section.id)) return draft;
    return {
      ...draft,
      sections: [...draft.sections, output.section].slice(0, 30),
    };
  }
  if (output?.for === "assessment") {
    const questions = output.questions.flatMap((q) => (q.type === "question" ? [q] : []));
    const known = draft.assessment?.questions ?? [];
    if (questions.some((q) => known.some((k) => k.id === q.id))) return draft;
    return {
      ...draft,
      assessment: {
        passMark: draft.assessment?.passMark ?? PASS_MARK,
        questions: [...known, ...questions].slice(0, 40),
      },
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
