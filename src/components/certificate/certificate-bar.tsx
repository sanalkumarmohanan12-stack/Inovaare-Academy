import "server-only";
import Link from "next/link";
import { db } from "@/lib/db";

/**
 * The certificate of a finished training: a link to the training's finished page (products/[slug]/page.tsx), where it
 * is shown and downloaded. Shown at the top of its topics once every topic is done and the final assessment is passed;
 * nothing otherwise.
 */
export async function CertificateBar({
  userId,
  productId,
  slug,
  name,
  complete,
}: {
  userId: string;
  productId: string;
  /** The training's slug, for its finished page. */
  slug: string;
  name: string;
  /** Every topic of the training is done. */
  complete: boolean;
}) {
  if (!complete) return null;
  const certificate = await db.certificate.findUnique({
    where: { userId_productId: { userId, productId } },
    select: { id: true },
  });
  if (!certificate) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-[#b9e3c8] bg-linear-to-r from-[#e6f6ec] to-surface px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#2c8a59] text-white">
        <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden="true">
          <path
            d="M6.5 9a5.5 5.5 0 1 0 11 0 5.5 5.5 0 1 0-11 0M8.7 13.6 7.5 21l4.5-2.6 4.5 2.6-1.2-7.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <p className="min-w-0 flex-1">
        <strong>You completed {name}.</strong>{" "}
        <span className="text-muted">Your certificate is ready.</span>
      </p>
      {/* The finished training's page shows the certificate, and downloads it. */}
      <Link href={`/products/${slug}`} className="btn-quiet">
        View
      </Link>
    </div>
  );
}
