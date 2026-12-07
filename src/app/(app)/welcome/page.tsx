import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Link from "next/link";
import { ViewTransition } from "react";
import { Novi } from "@/components/novi/novi";
import { SubjectIcon } from "@/components/subject-icon";
import { listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { LIBRARY, OPEN_PRODUCT, productName } from "@/lib/page-transitions";
import { listProducts, type Product } from "@/lib/products";
import { requireUser } from "@/lib/session";
import { hasVoice } from "@/lib/voice";
import styles from "./library.module.css";

export const metadata: Metadata = { title: "Library" };

/** For the names of the subjects. */
const outfit = Outfit({ subsets: ["latin"] });

const SECTIONS = [
  { id: "COMPLIANCE", title: "Compliance", unit: "trainings" },
  { id: "PRODUCT", title: "Product", unit: "products" },
] as const;

/** The library: compliance trainings on one side, and products on the other. */
export default async function WelcomePage() {
  const user = await requireUser();
  const [enrolled, products, topics] = await Promise.all([
    listEnrolledCourses(user.id),
    listProducts(),
    suggestTopics(user.id),
  ]);
  const name = firstName(user.name);

  /** How much of a product's courses this person has completed, from 0 to 100. */
  function progressIn({ courses }: Product) {
    const lessons = courses.flatMap((c) => c.modules).reduce((n, m) => n + m._count.lessons, 0);
    const completed = enrolled
      .filter((e) => courses.some((c) => c.slug === e.slug))
      .reduce((n, e) => n + e.completed, 0);
    return lessons ? Math.floor((completed / lessons) * 100) : 0;
  }

  return (
    <>
      <h1 className="sr-only">Library</h1>
      <ViewTransition {...LIBRARY}>
        <div className={styles.library}>
          {SECTIONS.map(({ id, title, unit }) => {
            const items = products.filter((p) => p.section === id);
            return (
              <section key={id} aria-labelledby={id} className={styles.section}>
                <div className={styles.heading}>
                  <h2 id={id} className="text-xl font-bold">
                    {title}
                  </h2>
                  <p className="text-sm text-white/85">
                    {items.length} {unit}
                  </p>
                </div>
                <ul className={styles.cards}>
                  {items.map((product) => {
                    const { slug, name, icon, courses } = product;
                    const ready = courses.length > 0;
                    const progress = progressIn(product);
                    return (
                      <li key={slug} className={styles.card} data-ready={ready}>
                        <span className={styles.icon}>
                          <SubjectIcon slug={slug} icon={icon} className="size-5.5" />
                        </span>
                        <div className="min-w-0 flex-1 leading-snug">
                          <h3 className={`${outfit.className} ${styles.name} wrap-break-word`}>
                            <Link href={`/products/${slug}`} transitionTypes={OPEN_PRODUCT}>
                              <ViewTransition {...productName(slug)}>
                                <span className="inline-block">{name}</span>
                              </ViewTransition>
                            </Link>
                          </h3>
                          {ready ? (
                            <div className={styles.progress}>
                              <div
                                role="progressbar"
                                aria-label={`Your progress in ${name}`}
                                aria-valuenow={progress}
                                className={styles.track}
                              >
                                <div style={{ width: `${progress}%` }} />
                              </div>
                              <span aria-hidden="true">{progress}%</span>
                            </div>
                          ) : (
                            <p className="sr-only">No courses yet</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </ViewTransition>

      <Novi
        name={name}
        naturalVoice={hasVoice()}
        topics={topics}
        vocabulary={[
          ...products.flatMap((p) => [p.name, ...p.courses.map((c) => c.title)]),
          ...topics,
          "open enter start library compliance product course lesson",
        ]}
      />
    </>
  );
}
