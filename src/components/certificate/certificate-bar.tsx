import "server-only";
import Link from "next/link";
import { db } from "@/lib/db";

/**
 * The certificate of a finished training, to download. Shown at the top of its pages once every topic is done and the
 * final assessment is passed; nothing otherwise.
 */
export async function CertificateBar({
  userId,
  productId,
  name,
  complete,
}: {
  userId: string;
  productId: string;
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
      <div className="flex flex-wrap gap-2">
        <Link href={`/certificates/${certificate.id}`} className="btn-quiet">
          View
        </Link>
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
      </div>
    </div>
  );
}
