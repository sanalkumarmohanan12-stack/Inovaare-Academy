// Signing in leaves a note in this tab, so NOVI speaks first after a sign-in but not on every visit.
const KEY = "novi-greet";

export function requestGreeting() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Storage is blocked. NOVI waits to be tapped instead.
  }
}

/** True once after each sign-in. */
export function takeGreeting() {
  try {
    const due = sessionStorage.getItem(KEY) !== null;
    sessionStorage.removeItem(KEY);
    return due;
  } catch {
    return false;
  }
}
