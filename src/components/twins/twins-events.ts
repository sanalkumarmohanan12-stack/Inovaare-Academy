import type { TalkPhase } from "./twins-feelings";

/**
 * How the twins react to what just happened. "hello" greets the person, "start" is a lesson
 * starting, "oops" kind sympathy for a mistake, "yay" a celebration (signing in), "right" a right
 * answer, "done" a lesson finished, "passed" an assessment passed, and "certificate" the big one: a
 * certificate earned.
 */
export type TwinsMood =
  "hello" | "start" | "oops" | "yay" | "right" | "done" | "passed" | "certificate";
export const TWINS_EVENT = "elevate-twins";
/** Where a conversation with the twins is, so every twins logo on the page can show it. */
export const TWINS_TALK_EVENT = "elevate-twins-talk";
/** The twins have rolled down a training's topics and are back in the logo (topics-roll.tsx). */
export const TOPICS_ROLLED_EVENT = "elevate-topics-rolled";

/** Makes every twins logo on the page react. */
export function cueTwins(mood: TwinsMood) {
  window.dispatchEvent(new CustomEvent<TwinsMood>(TWINS_EVENT, { detail: mood }));
}

/** Tells every twins logo on the page that they are listening, thinking, talking, or done. */
export function tellTwins(phase: TalkPhase) {
  window.dispatchEvent(new CustomEvent<TalkPhase>(TWINS_TALK_EVENT, { detail: phase }));
}
