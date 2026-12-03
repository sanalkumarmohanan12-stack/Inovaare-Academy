import type { Metadata } from "next";
import Link from "next/link";
import { ProductIcon } from "@/components/product-icon";
import { PEAKS, PEAKS_VIEWBOX } from "@/lib/brand";
import { listEnrolledCourses, suggestTopics } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { listProducts } from "@/lib/products";
import { requireUser } from "@/lib/session";
import { Novi } from "./novi";
import styles from "./products.module.css";
import { Tile3d } from "./tile-3d";

export const metadata: Metadata = { title: "Products" };

export default async function WelcomePage() {
  const user = await requireUser();
  const [enrolled, products, topics] = await Promise.all([
    listEnrolledCourses(user.id),
    listProducts(),
    suggestTopics(user.id),
  ]);
  const name = firstName(user.name);
  const current = enrolled.find((c) => c.next);

  return (
    <div data-full-page className={styles.page}>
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
              {current?.next ? (
                <>
                  Next lesson: <strong className="text-white">{current.next.title}</strong>
                </>
              ) : (
                "Choose a product, or tell NOVI what you want to learn."
              )}
            </p>
          </div>
          {current?.next && (
            <Link
              href={`/lessons/${current.next.id}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-glow px-4 font-semibold text-night transition-colors hover:bg-white focus-visible:outline-white sm:px-5"
            >
              {current.completed ? "Continue" : "Start lesson"}
            </Link>
          )}
        </div>
      </section>

      <section className="flex flex-1 flex-col px-3 py-2 sm:px-8 sm:py-4 xl:px-10 [@media(max-height:30rem)]:sm:py-2">
        <h2 className="sr-only">Products</h2>
        <ul className={styles.tiles}>
          {products.map(({ id, slug, name, courses }) => {
            const ready = courses.length > 0;
            return (
              <Tile3d key={id} ready={ready}>
                <div className={styles.picture}>
                  <ProductIcon slug={slug} />
                </div>
                <div>
                  <h3 className={`${styles.name} font-bold wrap-break-word`}>
                    <Link href={`/products/${slug}`} className="after:absolute after:inset-0">
                      {name}
                    </Link>
                  </h3>
                  <p
                    className={`${styles.count} ${ready ? "font-semibold text-glow" : "text-muted max-sm:sr-only"}`}
                  >
                    {!ready
                      ? "No courses yet"
                      : `${courses.length} ${courses.length === 1 ? "course" : "courses"}`}
                  </p>
                </div>
              </Tile3d>
            );
          })}
        </ul>
      </section>

      <Novi
        name={name}
        topics={topics}
        vocabulary={[
          ...products.flatMap((p) => [p.name, ...p.courses.map((c) => c.title)]),
          ...topics,
          "open enter start product course lesson",
        ]}
      />
    </div>
  );
}
