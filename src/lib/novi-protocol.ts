/** What the browser and /api/novi send each other. Each event is one line of JSON. */
export type NoviLink = { href: string; title: string; detail: string };
export type NoviEvent =
  | { type: "text"; text: string }
  | { type: "links"; links: NoviLink[] }
  /** Go to this page once NOVI has finished speaking. */
  | { type: "open"; href: string }
  /** The person is finished. Stop listening until they call NOVI again. */
  | { type: "end" }
  | { type: "failed" };

export type Turn = { role: "user" | "assistant"; text: string };

export const MAX_QUESTION = 500;
export const MAX_TURNS = 12;
export const MAX_TURN_LENGTH = 4000;
