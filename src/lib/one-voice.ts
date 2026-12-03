// NOVI and the lesson are on the same page. When one starts talking, the other stops.

type Who = "novi" | "lesson";
const NAME = "someone-talks";

export const startsTalking = (who: Who) =>
  window.dispatchEvent(new CustomEvent<Who>(NAME, { detail: who }));

/** Calls back when this one starts talking. Returns a function that stops listening. */
export function whenTalking(who: Who, callback: () => void) {
  const listener = (event: Event) => {
    if ((event as CustomEvent<Who>).detail === who) callback();
  };
  window.addEventListener(NAME, listener);
  return () => window.removeEventListener(NAME, listener);
}
