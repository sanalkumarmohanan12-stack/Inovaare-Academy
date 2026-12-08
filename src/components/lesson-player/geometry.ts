import type { CardLayout, StepKind } from "@/generated/prisma/enums";
import type { QuizView } from "@/lib/quiz";

export type Step = {
  id: string;
  kind: StepKind;
  title: string;
  narration: string;
  bullets: string[];
  layout: CardLayout;
  note: string | null;
  screenshot: { src: string; width: number; height: number } | null;
  /** [left, top, right, bottom], each from 0 to 1 of the screenshot. */
  target: [number, number, number, number] | null;
  audio: string | null;
  /** The instructor saying the narration. Played instead of the audio. */
  video: string | null;
  /** A picture shown before the video plays. */
  poster: string | null;
  /** Only for a QUIZ. */
  quiz: QuizView | null;
};

type Size = { width: number; height: number };
type View = { zoom: number; x: number; y: number };

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

/** The screenshot's size when all of it fits on the stage, and where it goes. */
export function fitScreenshot(shot: Size, stage: Size) {
  const margin = Math.min(stage.width, stage.height) * 0.04;
  const scale = Math.min(
    (stage.width - 2 * margin) / shot.width,
    (stage.height - 2 * margin) / shot.height,
  );
  const width = shot.width * scale;
  const height = shot.height * scale;
  return { scale, width, height, x: (stage.width - width) / 2, y: (stage.height - height) / 2 };
}

type Fit = ReturnType<typeof fitScreenshot>;

/** Moves in on the target, until its text is about as large as in the real application. */
export function zoomTo(target: NonNullable<Step["target"]>, fit: Fit, stage: Size): View {
  const [left, top, right, bottom] = target;
  const zoom = Math.max(
    1,
    Math.min(
      (0.8 * stage.width) / ((right - left) * fit.width),
      (0.7 * stage.height) / ((bottom - top) * fit.height),
      1.15 / fit.scale,
    ),
  );
  // Centre the target, but don't show empty space beside the screenshot that isn't needed.
  const place = (room: number, size: number, centre: number) =>
    zoom * size <= room
      ? (room - zoom * size) / 2
      : between(room - zoom * size, room / 2 - zoom * centre * size, 0);
  return {
    zoom,
    x: place(stage.width, fit.width, (left + right) / 2),
    y: place(stage.height, fit.height, (top + bottom) / 2),
  };
}

/** Roughly where the target is, for a hint. */
export function whereIs([left, top, right, bottom]: NonNullable<Step["target"]>) {
  const third = (value: number) => (value < 1 / 3 ? 0 : value < 2 / 3 ? 1 : 2);
  const row = ["top", "middle", "bottom"][third((top + bottom) / 2)];
  const column = ["left", "middle", "right"][third((left + right) / 2)];
  if (row === column) return "in the middle of the screen";
  if (column === "middle") return `in the ${row} part of the screen`;
  if (row === "middle") return `on the ${column} side of the screen`;
  return `near the ${row} ${column} of the screen`;
}

/**
 * The caption when some part (0 to 1) of the narration has been heard. Where a scene asks a question, the answer is on
 * a new line. The learner gets 4.5 seconds to think (see video/build.ts), and shouldn't read it before that.
 */
export function saidBy(narration: string, part: number): string {
  const [question, answer] = narration.split("\n");
  if (!answer) return narration;
  const spoken = (text: string) => text.length * 62;
  const start = (4800 + spoken(question)) / (5700 + spoken(question) + spoken(answer));
  return part < start ? question : `${question} ${answer}`;
}
