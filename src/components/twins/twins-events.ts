/** How the twins react to the form: "oops" is kind sympathy for a mistake, "yay" a celebration. */
export type TwinsMood = "oops" | "yay";
export const TWINS_EVENT = "elevate-twins";

/** Makes every twins logo on the page react. */
export function cueTwins(mood: TwinsMood) {
  window.dispatchEvent(new CustomEvent<TwinsMood>(TWINS_EVENT, { detail: mood }));
}
