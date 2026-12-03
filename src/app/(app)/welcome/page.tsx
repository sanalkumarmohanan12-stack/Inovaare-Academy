import type { Metadata } from "next";
import Link from "next/link";
import { Novi } from "@/components/novi/novi";
import { ProductArt } from "@/components/product-art";
import { PEAKS, PEAKS_VIEWBOX } from "@/lib/brand";
import { listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { listProducts, type Product } from "@/lib/products";
import { requireUser } from "@/lib/session";
import { hasVoice } from "@/lib/voice";
import { MotionProvider, MotionToggle, ProductTile, ProductTiles } from "./product-tiles";
import styles from "./products.module.css";

export const metadata: Metadata = { title: "Products" };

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
    <MotionProvider>
      <div className={styles.page}>
        <section className="relative overflow-hidden bg-linear-to-r from-stage to-night text-white">
          <div aria-hidden="true" className={`${styles.grid} absolute inset-0`} />
          <svg
            aria-hidden="true"
            viewBox={PEAKS_VIEWBOX}
            className="absolute right-72 -bottom-4 hidden w-40 fill-none stroke-glow/50 lg:block"
            strokeWidth="5"
          >
            <path d={PEAKS} />
          </svg>
          <div className="relative flex items-center justify-between gap-4 px-4 py-3 sm:px-8 xl:px-10 [@media(min-height:48rem)]:py-5">
            <div className="min-w-0 items-baseline gap-x-5 [@media(max-height:32rem)]:flex">
              <h1 className="text-xl font-bold wrap-break-word sm:text-2xl [@media(min-height:48rem)]:sm:text-3xl">
                Welcome, {name}
              </h1>
              <p className="text-sm text-pretty text-white/85 sm:text-base">
                Choose a product, or tell NOVI what you want to learn.
              </p>
            </div>
            <MotionToggle />
          </div>
        </section>

        <section className="flex flex-1 flex-col px-3 py-2 sm:px-8 sm:py-4 xl:px-10 [@media(max-height:30rem)]:sm:py-2">
          <h2 className="sr-only">Products</h2>
          <ProductTiles>
            {products.map((product) => {
              const { id, slug, name, courses } = product;
              const ready = courses.length > 0;
              const progress = progressIn(product);
              return (
                <ProductTile key={id} ready={ready}>
                  <div className={styles.picture}>
                    <ProductArt slug={slug} />
                  </div>
                  <div>
                    <h3 className={`${styles.name} font-bold wrap-break-word`}>
                      <Link href={`/products/${slug}`} className="after:absolute after:inset-0">
                        {name}
                      </Link>
                    </h3>
                    <p
                      className={`${styles.count} max-sm:sr-only ${ready ? "text-white/85" : "text-muted"}`}
                    >
                      {!ready
                        ? "No courses yet"
                        : `${courses.length} ${courses.length === 1 ? "course" : "courses"}`}
                    </p>
                    {ready && (
                      <div className={`${styles.count} ${styles.progress}`}>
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
                    )}
                  </div>
                </ProductTile>
              );
            })}
          </ProductTiles>
        </section>

        <Novi
          name={name}
          naturalVoice={hasVoice()}
          topics={topics}
          vocabulary={[
            ...products.flatMap((p) => [p.name, ...p.courses.map((c) => c.title)]),
            ...topics,
            "open enter start product course lesson",
          ]}
        />
      </div>
    </MotionProvider>
  );
}
