import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CertificateBar } from "@/components/certificate/certificate-bar";
import { PageBody } from "@/components/page-body";
import { SubjectIcon } from "@/components/subject-icon";
import { PRODUCT_NAME } from "@/lib/brand";
import { getOutline, lessonsIn } from "@/lib/courses";
import { TO_LIBRARY } from "@/lib/page-transitions";
import { requireUser } from "@/lib/session";

/** Opens the learner's next topic. Stays here if there is none. */
export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const user = await requireUser();
  const product = await getOutline(slug, user.id);
  if (!product) notFound();

  const lessons = lessonsIn(product.courses);
  const next = lessons.find((l) => !l.completed);
  if (next) redirect(`/products/${slug}/${next.id}`);

  return (
    <PageBody>
      <title>{`${product.name} · ${PRODUCT_NAME}`}</title>
      <CertificateBar
        userId={user.id}
        productId={product.id}
        name={product.name}
        complete={lessons.length > 0}
      />
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand text-white">
          <SubjectIcon slug={product.slug} icon={product.icon} className="size-8" />
        </div>
        <h1 className="min-w-0 text-3xl font-bold wrap-break-word sm:text-4xl">{product.name}</h1>
      </div>
      <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
        <h2 className="text-xl font-bold">
          {lessons.length ? "You've completed this training" : "No courses yet"}
        </h2>
        <p className="mt-2 text-muted">
          {lessons.length
            ? "Well done! You can come back to any topic in the list whenever you need it."
            : `Courses for ${product.name} will appear here when they are published.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/welcome" transitionTypes={TO_LIBRARY} className="btn-quiet">
            Back to the library
          </Link>
        </div>
      </div>
    </PageBody>
  );
}
