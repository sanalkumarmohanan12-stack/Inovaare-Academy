import { ViewTransition } from "react";
import { TwinsLogo } from "@/components/twins/twins-logo";
import { PRODUCT } from "@/lib/brand";
import { BRAND } from "@/lib/page-transitions";
import styles from "./auth.module.css";

/** The left of the sign-in page: the twins as Elevate's logo, the name, and what the twins stand for. Phones have no room for it. */
export function BrandPanel() {
  return (
    <aside
      aria-label={`Inovaare ${PRODUCT}`}
      className="sticky top-0 hidden h-dvh flex-col justify-center pl-[8vw] lg:flex"
    >
      <TwinsLogo className={styles.twins} />
      <ViewTransition {...BRAND}>
        <p className={styles.wordmark}>
          <span className={styles.company}>Inovaare</span>
          <span className={styles.product}>{PRODUCT}</span>
        </p>
      </ViewTransition>
      <p className={styles.line}>
        One helps you <strong>get it right</strong>.
        <br />
        One helps you <strong>prove it</strong>.
      </p>
      <p className={styles.names}>Meet Ally and Apex, your guides through every training.</p>
    </aside>
  );
}
