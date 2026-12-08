import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Builder } from "@/components/admin/builder";
import { requireAdmin } from "@/lib/session";
import { getConnections } from "@/lib/studio/connections";
import { getState } from "@/lib/studio/state";
import { getTrainingOf } from "@/lib/studio/training";

export const metadata: Metadata = { title: "Edit training" };

export default async function TrainingPage({ params }: PageProps<"/admin/[slug]">) {
  await requireAdmin();
  const { slug } = await params;
  // Imported trainings, like HIPAA, aren't found here.
  const training = await getTrainingOf(slug);
  if (!training) notFound();
  const { id, draft, version, course, publishedVersion } = training;
  return (
    <Builder
      key={id}
      id={id}
      slug={slug}
      name={training.product.name}
      first={{ draft, version, state: await getState(training) }}
      connections={getConnections()}
      live={course?.published ?? false}
      publishedVersion={publishedVersion}
      certificate={{
        signer: training.signer,
        signerTitle: training.signerTitle,
        signature: training.signature,
      }}
    />
  );
}
