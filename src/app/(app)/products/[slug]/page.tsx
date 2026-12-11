import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Certificate } from "@/components/certificate/certificate";
import { Loading } from "@/components/loading";
import { PageBody } from "@/components/page-body";
import { SubjectIcon } from "@/components/subject-icon";
import { PRODUCT_NAME } from "@/lib/brand";
import { dateOf, percentOf, toData } from "@/lib/certificates";
import { getOutline, lessonsIn } from "@/lib/courses";
import { db } from "@/lib/db";
import { firstName } from "@/lib/first-name";
import { TO_LIBRARY } from "@/lib/page-transitions";
import { requireUser } from "@/lib/session";
import styles from "./completed.module.css";

/**
 * Opens the learner's next topic. With every topic done, celebrates the finished training. It has a loading state of
 * its own, so that coming here from one of the training's topics (the certificate's View) shows at once.
 */
export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <Loading />
        </div>
      }
    >
      <Training params={params} />
    </Suspense>
  );
}

async function Training({ params }: Pick<PageProps<"/products/[slug]">, "params">) {
  const { slug } = await params;
  const user = await requireUser();
  const product = await getOutline(slug, user.id);
  if (!product) notFound();

  const lessons = lessonsIn(product.courses);
  const next = lessons.find((l) => !l.completed);
  if (next) redirect(`/products/${slug}/${next.id}`);

  const title = <title>{`${product.name} · ${PRODUCT_NAME}`}</title>;
  if (lessons.length === 0)
    return (
      <PageBody>
        {title}
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand text-white">
            <SubjectIcon slug={product.slug} icon={product.icon} className="size-8" />
          </div>
          <h1 className="min-w-0 text-3xl font-bold wrap-break-word sm:text-4xl">{product.name}</h1>
        </div>
        <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-xl font-bold">No courses yet</h2>
          <p className="mt-2 text-muted">
            Courses for {product.name} will appear here when they are published.
          </p>
          <div className="mt-6">
            <Link href="/welcome" transitionTypes={TO_LIBRARY} className="btn-quiet">
              Back to the library
            </Link>
          </div>
        </div>
      </PageBody>
    );

  const certificate = await db.certificate.findUnique({
    where: { userId_productId: { userId: user.id, productId: product.id } },
    include: { product: { select: { slug: true } } },
  });
  const minutes = lessons.reduce((n, l) => n + l.minutes, 0);
  const name = firstName(user.name);

  return (
    <PageBody>
      {title}
      <section className={styles.hero} data-certified={certificate ? "" : undefined}>
        <div className={styles.words}>
          <p className={styles.badge}>
            <CheckIcon />
            {certificate ? "Certified" : "Training complete"}
          </p>
          <h1 className={styles.title}>{name ? `You did it, ${name}!` : "You did it!"}</h1>
          <p className={styles.lead}>
            {certificate ? (
              <>
                You are now{" "}
                <strong>
                  {PRODUCT_NAME} {product.name}
                </strong>{" "}
                certified.
              </>
            ) : (
              <>
                You have completed <strong>{product.name}</strong>.
              </>
            )}
          </p>
          <p className={styles.note}>
            Every topic is done{certificate ? " and the final assessment is passed" : ""}. What you
            learned here makes your everyday work easier and safer, for you and for our members.
          </p>
          {certificate && (
            <div className={styles.actions}>
              {/* A file to download, so the browser saves it instead of opening a page. */}
              <a href={`/api/certificates/${certificate.id}`} download className="btn gap-2">
                <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden="true">
                  <path
                    d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Download certificate
              </a>
              <Link href={`/certificates/${certificate.id}`} className={styles.light}>
                View certificate
              </Link>
            </div>
          )}
        </div>
        {certificate && (
          <Link
            href={`/certificates/${certificate.id}`}
            className={styles.paper}
            aria-label="View your certificate"
          >
            <Certificate data={toData(certificate)} />
          </Link>
        )}
      </section>

      <dl className={styles.stats}>
        <Stat label="Topics completed" value={`${lessons.length} of ${lessons.length}`} />
        <Stat
          label="Time learning"
          value={minutes >= 60 ? `${hours(minutes)}` : `${minutes} min`}
        />
        {certificate ? (
          <>
            <Stat label="Final score" value={`${percentOf(certificate)}%`} />
            <Stat label="Certified on" value={dateOf(certificate.issuedAt)} />
          </>
        ) : (
          <Stat label="Courses" value={String(product.courses.length)} />
        )}
      </dl>

      <h2 className={styles.next}>Keep it going</h2>
      <div className={styles.cards}>
        <Link href={`/products/${slug}/${lessons[0].id}`} className={styles.card}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
            </svg>
          </span>
          <span>
            <strong>Refresh a topic</strong>
            <span>Any topic in the list is yours to come back to whenever you need it.</span>
          </span>
        </Link>
        <Link href="/welcome" transitionTypes={TO_LIBRARY} className={styles.card}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M5 4.5h4v15H5zM10 4.5h4v15h-4zM15.2 5.3l3.8-1 3.9 14.5-3.9 1z" />
            </svg>
          </span>
          <span>
            <strong>Find your next training</strong>
            <span>Back to the Library, to start something new.</span>
          </span>
        </Link>
      </div>
    </PageBody>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.stat}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const hours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
