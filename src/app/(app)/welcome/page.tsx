import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import { ViewTransition } from "react";
import { Novi } from "@/components/novi/novi";
import { ProductTour } from "@/components/tour/product-tour";
import { audienceOf } from "@/lib/audience";
import { subjectDrawing, subjectPicture, subjectTint } from "@/components/subject-icon";
import { DRAWINGS } from "@/components/topic-icons";
import { listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { LIBRARY, OPEN_PRODUCT, productName } from "@/lib/page-transitions";
import { coverOf } from "@/lib/covers";
import { listProducts, type Product } from "@/lib/products";
import { requireUser, signedInAt } from "@/lib/session";
import { hasVoice } from "@/lib/voice";
import { BookIcon } from "./book-icon";
import { LibraryArrival } from "./library-arrival";
import styles from "./library.module.css";

export const metadata: Metadata = { title: "Library" };

/** For the names of the shelves: the lettering of the Elevate presentation (Source Sans 3). */
const sourceSans = localFont({
  src: "../../../fonts/source-sans-3-latin-wght.woff2",
  weight: "200 900",
});

/** The typeface of the titles: round and friendly, like Ally and Apex. */
const nunito = Nunito({ subsets: ["latin"], weight: ["800", "900"] });

const SECTIONS = [
  {
    id: "COMPLIANCE",
    title: "Compliance",
    what: "Rules we all follow",
    unit: "trainings",
    columns: 4,
  },
  {
    id: "PRODUCT",
    title: "Products",
    what: "Learn Inovaare’s products",
    unit: "products",
    columns: 5,
  },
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
        <div className={styles.library} data-arrive>
          <LibraryArrival name={name} signedIn={await signedInAt()} />
          <div className={styles.bookcase} data-single={shelves.length === 1 || undefined}>
            {shelves.map(({ id, title, columns }, shelf) => {
              const items = products.filter((p) => p.section === id);
              return (
                <section
                  key={id}
                  aria-labelledby={id}
                  className={styles.compartment}
                  data-kind={id === "COMPLIANCE" ? "compliance" : "product"}
                  style={{ "--cols": columns } as React.CSSProperties}
                >
                  <h2 id={id} className={`${sourceSans.className} ${styles.heading}`}>
                    <span
                      className={styles.sign}
                      data-sign={id === "COMPLIANCE" ? "compliance" : "product"}
                    >
                      <span aria-hidden="true" className={styles.badge}>
                        {id === "COMPLIANCE" ? <ShieldIcon /> : <BoxIcon />}
                      </span>
                      <span className={styles.name}>{title}</span>
                    </span>
                  </h2>
                  <ul className={styles.shelf}>
                    {items.map((product, i) => {
                      const { slug, name, icon, courses } = product;
                      const hasCourses = courses.length > 0;
                      const progress = progressIn(product);
                      const tint = subjectTint(slug, icon);
                      const cover = coverOf(product.cover, i * 3 + shelf * 5);
                      const passed = hasCourses && progress >= 100;
                      return (
                        <li
                          key={slug}
                          className={styles.book}
                          data-ready={hasCourses}
                          style={
                            {
                              "--light": cover.light,
                              "--cover": cover.color,
                              "--deep": cover.deep,
                              "--side": cover.side,
                              "--side-color": cover.side,
                              "--tint": tint,
                              "--i": i,
                            } as React.CSSProperties
                          }
                        >
                          <div className={styles.volume}>
                            <span aria-hidden="true" className={styles.spine} />
                            <span aria-hidden="true" className={styles.shine} />
                            {progress > 0 && !passed && (
                              <span aria-hidden="true" className={styles.ribbon} />
                            )}
                            {passed && <Star />}
                            <div className={styles.front}>
                              <BookIcon
                                d={DRAWINGS[subjectDrawing(slug, icon)]}
                                color={tint}
                                picture={subjectPicture(slug, icon)}
                              />
                              <h3 className={`${nunito.className} ${styles.title}`}>
                                <Link href={`/products/${slug}`} transitionTypes={OPEN_PRODUCT}>
                                  <ViewTransition {...productName(slug)}>
                                    <span className="inline-block">{name}</span>
                                  </ViewTransition>
                                </Link>
                              </h3>
                              {progress > 0 && !passed && (
                                <span aria-hidden="true" className={styles.bar}>
                                  <span style={{ width: `${progress}%` }} />
                                </span>
                              )}
                              <p className={`${nunito.className} ${styles.chip}`}>
                                {!hasCourses ? (
                                  "Coming soon"
                                ) : passed ? (
                                  "Passed! ★"
                                ) : progress > 0 ? (
                                  <>
                                    <span className="sr-only">Your progress: </span>
                                    {progress}% complete
                                  </>
                                ) : (
                                  "Start →"
                                )}
                              </p>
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

/** A gold star on a book that has been passed. */
/** The badge of Compliance: a shield with a tick. */
function ShieldIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z" />
      <path d="m8.8 12.2 2.3 2.3 4.3-4.6" />
    </svg>
  );
}

/** The badge of Products: a box. */
function BoxIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3Z" />
      <path d="m4 7.3 8 4.5 8-4.5M12 11.8v9.4" />
    </svg>
  );
}

function Star() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.star}>
      <path
        d="M12 1.5l3 7.3 7.8.7-5.9 5.2 1.8 7.7L12 18.3l-6.7 4.1 1.8-7.7-5.9-5.2 7.8-.7z"
        fill="#ffc21a"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
