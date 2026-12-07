import type { ViewTransitionProps } from "react";

/*
 * The page transitions (their animations are in globals.css). Links say which kind of move they
 * make, and the pages that come and go animate by it:
 *   sign-in       the sign-in page flies away through the glass, and the studio rises into place
 *   open-product  the library falls back, and the product's training zooms forward
 *   to-library    the other way
 */
export const SIGN_IN = ["sign-in"];
export const OPEN_PRODUCT = ["open-product"];
export const TO_LIBRARY = ["to-library"];

type Classes = NonNullable<ViewTransitionProps["enter"]>;
const only = (types: Record<string, string>): Classes => ({ ...types, default: "none" });

/** The INOVAARE Elevate lettering, which shrinks from the sign-in page into the bar at the top. */
export const BRAND = {
  name: "brand",
  share: only({ "sign-in": "brand-morph" }),
  default: "none",
} satisfies ViewTransitionProps;

/** A product's name, which moves from its card in the library to the top of its topics, and back. */
export const productName = (slug: string) =>
  ({
    name: `product-${slug}`,
    share: only({ "open-product": "name-morph", "to-library": "name-morph" }),
    default: "none",
  }) satisfies ViewTransitionProps;

export const AUTH_PAGE = {
  exit: only({ "sign-in": "auth-out" }),
  default: "none",
} satisfies ViewTransitionProps;
export const APP = {
  enter: only({ "sign-in": "app-in" }),
  default: "none",
} satisfies ViewTransitionProps;
export const LIBRARY = {
  exit: only({ "open-product": "library-out" }),
  // Also when it has finished loading, after the loading screen.
  enter: { "to-library": "library-in", default: "reveal" },
  default: "none",
} satisfies ViewTransitionProps;
/** Content that has finished loading rises gently into place, instead of popping in. */
export const REVEAL = { enter: "reveal", default: "none" } satisfies ViewTransitionProps;
/** The topics slide in from the side when they have loaded. */
export const REVEAL_SIDE = { enter: "reveal-side", default: "none" } satisfies ViewTransitionProps;

export const STUDIO_PAGE = {
  enter: only({ "open-product": "studio-in" }),
  exit: only({ "to-library": "studio-out" }),
  default: "none",
} satisfies ViewTransitionProps;
