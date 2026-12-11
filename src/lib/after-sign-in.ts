/**
 * Where to go after signing in: the page someone was sent to sign in from (?next=, as a training's link in a
 * notification email does), or the Library. Only a page of this app: never another site.
 */
export function afterSignIn(next: string | string[] | undefined) {
  const page = Array.isArray(next) ? next[0] : next;
  return page && /^\/(?![/\\])/.test(page) && !/[\s]/.test(page) ? page : "/welcome";
}
