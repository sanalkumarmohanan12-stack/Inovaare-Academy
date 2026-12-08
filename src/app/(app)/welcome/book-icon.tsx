"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { SCALE } from "./book-icon/scene";
import styles from "./library.module.css";

const load = () => import("./book-icon/player");
const IconPlayer = dynamic(load, { ssr: false, loading: () => null });

type Props = {
  /** The line drawing, for a subject that has no picture. */
  d: string;
  color: string;
  /** A realistic 3D picture of the subject. */
  picture: string | null;
};

/**
 * The subject's icon on a book: a realistic 3D picture, or else its drawing in its own color on a
 * cream roundel. When the book is pointed at or focused, a Remotion scene plays over it once.
 */
export function BookIcon({ d, color, picture }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const book = ref.current?.closest("li");
    if (!book || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Fetched while the page is idle, so that the first book plays at once.
    const idle = setTimeout(load, 1500);
    const on = () => setActive(true);
    const off = () => setActive(false);
    book.addEventListener("pointerenter", on);
    book.addEventListener("pointerleave", off);
    book.addEventListener("focusin", on);
    book.addEventListener("focusout", off);
    return () => {
      clearTimeout(idle);
      book.removeEventListener("pointerenter", on);
      book.removeEventListener("pointerleave", off);
      book.removeEventListener("focusin", on);
      book.removeEventListener("focusout", off);
    };
  }, []);

  return (
    <span ref={ref} aria-hidden="true" className={styles.emblem}>
      {picture ? (
        // A small, fixed picture from public/, which needs no optimizing.
        <img className={styles.picture} src={picture} alt="" width={192} height={192} />
      ) : (
        <span className={styles.roundel} style={{ "--tint": color } as React.CSSProperties}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={d} />
          </svg>
        </span>
      )}
      {active && (
        <span className={styles.alive} style={{ "--scale": SCALE } as React.CSSProperties}>
          <IconPlayer d={d} color={color} picture={picture} />
        </span>
      )}
    </span>
  );
}
