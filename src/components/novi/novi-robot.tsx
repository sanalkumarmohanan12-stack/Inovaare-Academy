import { useId } from "react";
import { PEAKS, PEAKS_VIEWBOX } from "@/lib/brand";
import styles from "./novi.module.css";
import type { Phase } from "./use-novi";

/** NOVI's picture. The eyes move to --look-x and --look-y, which are set by the widget. */
export function NoviRobot({ phase }: { phase: Phase }) {
  // Several robots can be in the document at once, including on pages that Next keeps hidden.
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 138"
      data-phase={phase}
      className={styles.robot}
    >
      <defs>
        <linearGradient id={`${id}shell`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0.3" stopColor="#ffffff" />
          <stop offset="1" stopColor="#b3c5ee" />
        </linearGradient>
        <linearGradient id={`${id}visor`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#17358f" />
          <stop offset="1" stopColor="#071440" />
        </linearGradient>
      </defs>
      <g className={styles.waves} fill="none" stroke="var(--color-brand)" strokeWidth="3" strokeLinecap="round">
        <path d="M5 37q-7 13 0 26M115 37q7 13 0 26" />
        <path d="M-4 31q-10 19 0 38M124 31q10 19 0 38" />
      </g>
      <ellipse className={styles.shadow} cx="60" cy="133" rx="26" ry="4" />
      <g className={styles.float}>
        <g stroke="#7f98d4" strokeWidth="1.5" fill={`url(#${id}shell)`}>
          <rect className={styles.restingArm} x="27" y="84" width="13" height="38" rx="6.5" />
          <rect className={styles.arm} x="80" y="84" width="13" height="38" rx="6.5" />
          <path d="M33 88c0-10 54-10 54 0v12c0 17-11 25-27 25s-27-8-27-25Z" />
          <path d="M60 20V9" fill="none" strokeWidth="3" />
          <rect x="12" y="38" width="12" height="24" rx="6" />
          <rect x="96" y="38" width="12" height="24" rx="6" />
          <rect x="18" y="19" width="84" height="63" rx="27" />
        </g>
        <circle className={styles.light} cx="60" cy="8" r="5.5" />
        <rect x="27" y="29" width="66" height="43" rx="19" fill={`url(#${id}visor)`} />
        <g className={styles.eyes} fill="var(--color-glow)">
          <rect x="41" y="40" width="9" height="14" rx="4.5" />
          <rect x="70" y="40" width="9" height="14" rx="4.5" />
        </g>
        <ellipse className={styles.talk} cx="60" cy="62" rx="7" ry="4.5" fill="var(--color-glow)" />
        <path
          className={styles.smile}
          d="M53 60q7 5 14 0"
          fill="none"
          stroke="var(--color-glow)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <svg x="46" y="93" width="28" height="17.5" viewBox={PEAKS_VIEWBOX} fill="#ee2c38">
          <path d={PEAKS} />
        </svg>
      </g>
    </svg>
  );
}
