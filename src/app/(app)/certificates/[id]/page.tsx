import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Certificate } from "@/components/certificate/certificate";
import { PageBody } from "@/components/page-body";
import { getCertificate, toData } from "@/lib/certificates";
import { requireLearner } from "@/lib/session";

export const metadata: Metadata = { title: "Certificate" };

/** A certificate, for the learner who earned it, to look at and download. Admins can open everyone's. */
export default async function CertificatePage({ params }: PageProps<"/certificates/[id]">) {
  const user = await requireLearner();
  const { id } = await params;
  const certificate = await getCertificate(id, user);
  if (!certificate) notFound();
  const mine = certificate.userId === user.id;

  return (
    <PageBody>
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="mr-auto text-3xl font-bold">
            {mine ? "Your certificate" : `Certificate of ${certificate.learnerName}`}
          </h1>
          <Link href={`/products/${certificate.product.slug}`} className="btn-quiet">
            Back to the training
          </Link>
          <a href={`/api/certificates/${certificate.id}`} download className="btn gap-2">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="size-4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 3v10m-4-4 4 4 4-4M4 16h12" />
            </svg>
            Download PDF
          </a>
        </div>
        <div className="mt-6">
          <Certificate data={toData(certificate)} />
        </div>
      </div>
    </PageBody>
  );
}
