import "server-only";
import { db } from "../db";
import { autopilotView, type AutopilotView } from "./autopilot";
import type { Draft } from "./draft";
import { keepWorking, statesOf, type StepState } from "./jobs";
import { problemsOf, type LoadedTraining, type Problem } from "./training";
import { planOutput, type PlanOutput } from "./writer";

export type TrainingState = {
  version: number;
  /** Only when the page has an older version. */
  draft?: Draft;
  steps: Record<string, StepState>;
  problems: Problem[];
  /** Jobs that aren't finished. */
  left: number;
  /** What Claude was asked for. */
  plans: {
    id: string;
    topicId: string | null;
    state: "working" | "failed" | "ready";
    error: string | null;
    output: PlanOutput | null;
  }[];
  /** Claude building the whole training from the master prompt. */
  autopilot: AutopilotView | null;
};

/** How far everything in a training is. */
export async function getState({ id, draft, product, version, autopilot }: LoadedTraining) {
  const [steps, left, plans, auto] = await Promise.all([
    statesOf(draft, product.name),
    keepWorking(id),
    db.studioJob.findMany({
      // The autopilot's answers go into the draft in the worker, not on the page.
      where: { trainingId: id, kind: "PLAN", used: false },
      orderBy: { createdAt: "asc" },
    }),
    autopilotView({ id, draft, autopilot }),
  ]);
  return {
    version,
    steps,
    problems: problemsOf(draft, steps),
    left,
    plans: plans
      .filter((p) => (p.input as { auto?: unknown } | null)?.auto !== true)
      .map((p) => ({
        id: p.id,
        topicId: p.topicId,
        state: p.status === "DONE" ? "ready" : p.status === "FAILED" ? "failed" : "working",
        error: p.error,
        output: p.status === "DONE" ? planOutput.parse(p.output) : null,
      })),
    autopilot: auto,
  } satisfies TrainingState as TrainingState;
}
