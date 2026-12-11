"use client";

import { usePathname } from "next/navigation";

/**
 * Marks the page with the space it is in, so that the Library can be night blue and the Learning Studio white with a
 * blue top: a hidden marker as the first thing in the page, which app-shell.module.css looks for. Decided by the
 * address, because pages visited before stay in the document, hidden. It reads the address, so it goes in a Suspense
 * boundary of its own and the rest of the page doesn't wait for it.
 */
export function SpaceMark() {
  const path = usePathname();
  const space = /^\/(welcome(\/|$)|courses$|$)/.test(path)
    ? "library"
    : /^\/(products|lessons)\//.test(path)
      ? "studio"
      : undefined;
  return space ? <span hidden data-space={space} /> : null;
}
