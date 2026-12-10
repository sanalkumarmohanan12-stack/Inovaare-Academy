"use client";

import { usePathname } from "next/navigation";

/**
 * The page under the header, marked with the space it is in, so that the Library can be night blue and the Learning
 * Studio white with a blue top. Decided by the address, because pages visited before stay in the document, hidden.
 */
export function PageFrame({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const space = /^\/(welcome(\/|$)|courses$|$)/.test(path)
    ? "library"
    : /^\/(products|lessons)\//.test(path)
      ? "studio"
      : undefined;
  return (
    <div className={className} data-space={space}>
      {children}
    </div>
  );
}
