import type { Metadata } from "next";
import { Outfit, Playfair_Display } from "next/font/google";
import Link from "next/link";
import { ViewTransition } from "react";
import { Novi } from "@/components/novi/novi";
import { ProductTour } from "@/components/tour/product-tour";
import { audienceOf } from "@/lib/audience";
import { subjectDrawing, subjectPicture, subjectTint } from "@/components/subject-icon";
import { DRAWINGS } from "@/components/topic-icons";
import { listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { PEAKS, PEAKS_VIEWBOX } from "@/lib/brand";
import { firstName } from "@/lib/first-name";
import { LIBRARY, OPEN_PRODUCT, productName } from "@/lib/page-transitions";
import { coverColor } from "@/lib/covers";
import { listProducts, type Product } from "@/lib/products";
import { requireUser } from "@/lib/session";
import { hasVoice } from "@/lib/voice";
import { BookIcon } from "./book-icon";
import styles from "./library.module.css";

export const metadata: Metadata = { title: "Library" };

/** For the names of the shelves and the small capitals on the covers. */
const outfit = Outfit({ subsets: ["latin"] });

/** The typeface of the titles, on the cover and down the spine. */
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700"] });

const SECTIONS = [
  { id: "COMPLIANCE", title: "Compliance", unit: "books", columns: 4 },
  { id: "PRODUCT", title: "Product", unit: "books", columns: 5 },
] as const;

/** The library: one glass bookcase with every training as a book, compliance on the left and products on the right, on one screen. */
export default async function WelcomePage() {
  const user = await requireUser();
  const audience = audienceOf(user);
  // Prospects have a Learning Studio of their own: a tour of the products.
  if (audience === "PROSPECT") return <ProductTour user={user} />;
  const [enrolled, products, topics] = await Promise.all([
    listEnrolledCourses(user.id),
    listProducts(),
    suggestTopics(user.id),
  ]);
  const name = firstName(user.name);
  // Employees always see both compartments. Customers only those with trainings ticked for them.
  const shelves = SECTIONS.filter(
    (s) => audience === "EMPLOYEE" || products.some((p) => p.section === s.id),
  );

  /** How much of a product's courses this person has completed, from 0 to 100. */
  function progressIn({ courses }: Product) {
    const lessons = courses.flatMap((c) => c.modules).reduce((n, m) => n + m._count.lessons, 0);
    const completed = enrolled
      .filter((e) => courses.some((c) => c.slug === e.slug))
      .reduce((n, e) => n + e.completed, 0);
    return lessons ? Math.floor((completed / lessons) * 100) : 0;
  }

  if (shelves.length === 0) {
    return (
      <div className="mx-auto mt-16 max-w-xl px-4 text-center">
        <h1 className="text-2xl font-bold">Your trainings are on their way</h1>
        <p className="mt-2 text-lg text-muted">
          Inovaare is preparing the trainings for your company. They will appear here.
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">Library</h1>
      <ViewTransition {...LIBRARY}>
        <div className={styles.library}>
          <div className={styles.bookcase} data-single={shelves.length === 1 || undefined}>
            {shelves.map(({ id, title, unit, columns }, shelf) => {
              const items = products.filter((p) => p.section === id);
              return (
                <section
                  key={id}
                  aria-labelledby={id}
                  className={styles.compartment}
                  data-kind={id === "COMPLIANCE" ? "compliance" : "product"}
                  style={{ "--cols": columns } as React.CSSProperties}
                >
                  <h2 id={id} className={styles.plate}>
                    {id === "COMPLIANCE" ? <Shield /> : <Peaks />}
                    <span className={outfit.className}>{title}</span>
                    <span className={styles.count}>
                      {items.length} {unit}
                    </span>
                  </h2>
                  <ul className={styles.shelf}>
                    {items.map((product, i) => {
                      const { slug, name, icon, courses } = product;
                      const hasCourses = courses.length > 0;
                      const progress = progressIn(product);
                      const tint = subjectTint(slug, icon);
                      return (
                        <li
                          key={slug}
                          className={styles.book}
                          data-ready={hasCourses}
                          style={
                            {
                              "--cover": coverColor(product.cover, i * 3 + shelf * 5),
                              "--tint": tint,
                              "--i": i,
                            } as React.CSSProperties
                          }
                        >
                          <div className={styles.volume}>
                            <span aria-hidden="true" className={styles.spine}>
                              <span className={`${playfair.className} ${styles.spineTitle}`}>
                                {name}
                              </span>
                            </span>
                            {progress > 0 && <span aria-hidden="true" className={styles.ribbon} />}
                            <div className={styles.front}>
                              <span
                                aria-hidden="true"
                                className={`${outfit.className} ${styles.kicker}`}
                              >
                                {title}
                              </span>
                              <BookIcon
                                d={DRAWINGS[subjectDrawing(slug, icon)]}
                                color={tint}
                                picture={subjectPicture(slug, icon)}
                              />
                              <h3 className={`${playfair.className} ${styles.title}`}>
                                <Link href={`/products/${slug}`} transitionTypes={OPEN_PRODUCT}>
                                  <ViewTransition {...productName(slug)}>
                                    <span className="inline-block">{name}</span>
                                  </ViewTransition>
                                </Link>
                              </h3>
                              {hasCourses ? (
                                <p className={`${outfit.className} ${styles.percent}`}>
                                  <span className="sr-only">Your progress: </span>
                                  {progress}% complete
                                </p>
                              ) : (
                                <p className={styles.soon}>Coming soon</p>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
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

/** The mark of the compliance shelf: a shield with a tick. */
function Shield() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.mark}>
      <path
        d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.4 7.5 10 4.3-1.6 7.5-5.4 7.5-10v-6Z"
        fill="currentColor"
        opacity="0.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="m8.5 12 2.4 2.4 4.6-4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The mark of the product shelf: Inovaare's peaks. */
function Peaks() {
  return (
    <svg aria-hidden="true" viewBox={PEAKS_VIEWBOX} className={styles.mark}>
      <path d={PEAKS} fill="currentColor" />
    </svg>
  );
}
