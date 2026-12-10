import type { TalkPhase } from "../twins/twins-feelings";
import styles from "./novi.module.css";

/**
 * The guide's button in the corner: an ear and sound waves on a glossy night-blue disc. The waves pulse while it
 * listens, and run outwards while it speaks.
 */
export function HearingMark({ phase }: { phase: TalkPhase }) {
  return (
    <span className={styles.hearing} data-phase={phase} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        {/* The ear. */}
        <path
          className={styles.ear}
          d="M14.5 19a8.5 8.5 0 1 1 17 0c0 4.6-3.4 6.4-5.2 8.2-1.8 1.8-1.4 5.4-4.9 7.6-2.9 1.9-6.4.6-7.4-1.9"
        />
        <path className={styles.ear} d="M19 19.4a4 4 0 0 1 8 0c0 2.2-2.4 2.6-2.4 4.9" />
        {/* Sound waves, near and far. */}
        <path className={`${styles.wave} ${styles.near}`} d="M35.5 15.5a10.5 10.5 0 0 1 0 12" />
        <path className={`${styles.wave} ${styles.far}`} d="M40 11.5a16 16 0 0 1 0 20" />
      </svg>
    </span>
  );
}
