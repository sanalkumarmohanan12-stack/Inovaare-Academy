import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseList } from "@/components/course-list";
import { ProductArt } from "@/components/product-art";
import { PRODUCT_NAME } from "@/lib/brand";
import { getProduct } from "@/lib/products";
import { requireUser } from "@/lib/session";

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  await requireUser();
  const product = await getProduct(slug);
  if (!product) notFound();

  return (
    <>
      <title>{`${product.name} · ${PRODUCT_NAME}`}</title>
      <Link href="/welcome" className="font-semibold text-brand underline-offset-4 hover:underline">
        All products
      </Link>
      <div className="mt-5 flex items-center gap-4 sm:gap-5">
        <div data-play="once">
          <ProductArt slug={product.slug} className="h-20 w-26 shrink-0 sm:h-24 sm:w-31" />
        </div>
        <h1 className="min-w-0 text-3xl font-bold wrap-break-word sm:text-4xl">{product.name}</h1>
      </div>
      {product.courses.length > 0 ? (
        <CourseList courses={product.courses} />
      ) : (
        <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-xl font-bold">No courses yet</h2>
          <p className="mt-2 text-muted">
            Courses for {product.name} will appear here when they are published.
          </p>
          <Link href="/welcome" className="btn mt-6">
            Choose another product
          </Link>
        </div>
      )}
    </>
  );
}
