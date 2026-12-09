import { Outfit } from "next/font/google";
import Link from "next/link";
import { subjectDrawing, subjectPicture, subjectTint } from "@/components/subject-icon";
import { DRAWINGS } from "@/components/topic-icons";
import { listEnrolledCourses } from "@/lib/courses";
import { firstName } from "@/lib/first-name";
import { listProducts } from "@/lib/products";

const outfit = Outfit({ subsets: ["latin"] });

/**
 * The prospects' Learning Studio: every product ticked for prospects on the admin page, as a card with what it is
 * about and how much of its tour they have seen. No assessments, no certificates, no dashboard.
 */
export async function ProductTour({ user }: { user: { id: string; name: string } }) {
  const [products, enrolled] = await Promise.all([listProducts(), listEnrolledCourses(user.id)]);
  const ready = products.filter((p) => p.courses.length > 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      <section className="rounded-3xl bg-linear-to-br from-brand to-[#2b62dc] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
        <p
          className={`${outfit.className} text-sm font-semibold tracking-[0.18em] text-white/75 uppercase`}
        >
          Product tour
        </p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
          See how Inovaare works, {firstName(user.name)}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-white/85">
          Each tour walks you through a product with short videos and the real screens. Take them in
          any order, pause whenever you like, and come back later with the same email.
        </p>
      </section>

      {ready.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-line bg-surface p-8 text-center text-lg text-muted">
          The product tours are being prepared. Please check back soon.
        </p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ready.map((product) => {
            const { slug, name, icon, courses } = product;
            const total = courses
              .flatMap((c) => c.modules)
              .reduce((n, m) => n + m._count.lessons, 0);
            const seen = enrolled
              .filter((e) => courses.some((c) => c.slug === e.slug))
              .reduce((n, e) => n + e.completed, 0);
            const percent = total ? Math.min(100, Math.round((seen / total) * 100)) : 0;
            const picture = subjectPicture(slug, icon);
            const tint = subjectTint(slug, icon);
            const about = courses.find((c) => c.summary.trim())?.summary;
            return (
              <li
                key={slug}
                className="group relative flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-[0_4px_14px_rgb(13_23_48/0.06)] transition-shadow hover:shadow-[0_10px_28px_rgb(13_23_48/0.12)]"
              >
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="grid size-14 shrink-0 place-items-center rounded-2xl"
                    style={{ background: `color-mix(in srgb, ${tint} 14%, white)` }}
                  >
                    {picture ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={picture} alt="" className="size-10" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="size-8" style={{ color: tint }}>
                        <path
                          d={DRAWINGS[subjectDrawing(slug, icon)]}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <h2 className="min-w-0 text-xl leading-snug font-bold">
                    <Link
                      href={`/products/${slug}`}
                      className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-has-[:focus-visible]:underline"
                    >
                      {name}
                    </Link>
                  </h2>
                </div>
                {about && <p className="mt-3 line-clamp-3 text-muted">{about}</p>}
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted">
                      {total} {total === 1 ? "topic" : "topics"}
                    </span>
                    <span className="font-semibold text-accent">
                      {seen === 0 ? "Start the tour →" : seen >= total ? "Seen ✓" : "Continue →"}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${name}: seen`}
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
