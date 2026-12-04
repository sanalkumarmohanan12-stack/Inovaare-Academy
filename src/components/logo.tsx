import Image from "next/image";
import Link from "next/link";
import { PRODUCT } from "@/lib/brand";
import styles from "./logo.module.css";

/** The Inovaare logo, and the product name in the lettering of the sign-in page. */
export function Logo() {
  return (
    <Link
      href="/"
      className={`${styles.logo} text-[1.625rem] sm:text-[1.75rem] xl:text-[2.125rem]`}
    >
      <Image
        src="/inovaare.svg"
        alt="Inovaare"
        width={155}
        height={18}
        unoptimized
        loading="eager"
      />
      <span className={styles.name}>{PRODUCT}</span>
    </Link>
  );
}
