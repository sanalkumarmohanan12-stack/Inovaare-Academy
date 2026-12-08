import { Playfair_Display } from "next/font/google";
import type { CSSProperties } from "react";
import { PRODUCT_NAME } from "@/lib/brand";
import styles from "./certificate.module.css";

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700"], style: ["italic"] });

/** What a certificate says, as `src/lib/certificates.ts` has it. Empty fields are blanks to fill in. */
export type CertificateFields = {
  id: string | null;
  learnerName: string | null;
  trainingName: string;
  issuedAt: Date | null;
  score: number | null;
  signer: string | null;
  signerTitle: string | null;
  signature: string | null;
};

const date = (d: Date) => d.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

/**
 * A certificate on the page. It is laid out like the PDF that `certificatePdf` draws, in points of an A4 page
 * sideways, and grows and shrinks with its box.
 */
export function Certificate({ data }: { data: CertificateFields }) {
  /** A line whose baseline is `y` points from the top. */
  const at = (y: number, size: number): CSSProperties =>
    ({ "--y": y, "--size": size }) as CSSProperties;
  return (
    <div className={styles.box}>
      <article
        className={styles.paper}
        aria-label={`Certificate of Completion: ${data.trainingName}`}
      >
        <span className={styles.frame} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src="/inovaare.svg" alt="Inovaare" />
        <p className={styles.kicker} style={at(120, 15)}>
          Certificate of Completion
        </p>
        <span className={styles.rule} aria-hidden="true" />
        <p className={styles.say} style={at(178, 15)}>
          This is to certify that
        </p>
        <p
          className={`${styles.name} ${playfair.className}`}
          style={at(236, 40)}
          data-blank={data.learnerName ? undefined : ""}
        >
          {data.learnerName ?? "Learner's name"}
        </p>
        <p className={styles.say} style={at(282, 15)}>
          has successfully completed the training
        </p>
        <p className={styles.training} style={at(320, 24)}>
          {data.trainingName}
        </p>
        <p className={styles.score} style={at(350, 14)}>
          and passed its final assessment with a score of {data.score ?? "__"}%.
        </p>

        <div className={styles.date}>
          <p data-blank={data.issuedAt ? undefined : ""}>
            {data.issuedAt ? date(data.issuedAt) : "Date of completion"}
          </p>
          <span>Date</span>
        </div>
        <div className={styles.seal} aria-hidden="true">
          <b>Elevate</b>
          <i />
          <small>Certified</small>
        </div>
        <div className={styles.sign}>
          <div className={styles.ink}>
            {data.signature && (
              // The media route needs the viewer's cookies, which Next's image optimizer doesn't send.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/media/${data.signature}`}
                alt={`Signature of ${data.signer ?? "the signer"}`}
              />
            )}
          </div>
          <p data-blank={data.signer ? undefined : ""}>{data.signer || "Signer's name"}</p>
          <small data-blank={data.signerTitle ? undefined : ""}>
            {data.signerTitle || "Title"}
          </small>
        </div>
        <p className={styles.number}>
          Certificate no. {data.id ? data.id.slice(-10).toUpperCase() : "——————"} · {PRODUCT_NAME}
        </p>
      </article>
    </div>
  );
}
