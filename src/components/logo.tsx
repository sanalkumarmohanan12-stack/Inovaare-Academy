import Link from "next/link";
import { ViewTransition } from "react";
import { PRODUCT } from "@/lib/brand";
import { BRAND } from "@/lib/page-transitions";
import { TwinsLogo } from "./twins/twins-logo";
import styles from "./logo.module.css";

/** Elevate's logo: the twins Ally and Apex, as on the sign-in page but small and already together, and the name. */
export function Logo() {
  return (
    <ViewTransition {...BRAND}>
      <Link
        data-elevate-logo
        href="/"
        className={`${styles.logo} text-[1.875rem] sm:text-[2.125rem] xl:text-[2.625rem]`}
      >
        <TwinsLogo still className={styles.twins} />
        <span className={styles.name}>{PRODUCT}</span>
      </Link>
    </ViewTransition>
  );
}
