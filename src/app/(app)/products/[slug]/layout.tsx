import { Suspense, ViewTransition } from "react";
import { CertificateCheer } from "@/components/certificate-cheer";
import { Loading } from "@/components/loading";
import { Novi } from "@/components/novi/novi";
import { Topics } from "@/components/topics";
import { getOutline, lessonsIn, suggestTopics } from "@/lib/courses";
import { db } from "@/lib/db";
import { REVEAL, REVEAL_SIDE, STUDIO_PAGE } from "@/lib/page-transitions";
import { firstName } from "@/lib/first-name";
import { requireUser } from "@/lib/session";
import { hasVoice } from "@/lib/voice";

/** A product's training: its topics on the left, and the chosen one on the right. */
export default function ProductLayout({ children, params }: LayoutProps<"/products/[slug]">) {
  return (
    <ViewTransition {...STUDIO_PAGE}>
      <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none lg:flex-row">
        <Suspense
          fallback={
            <div className="mt-3.5 mr-2 mb-6 ml-3.5 hidden w-92 shrink-0 rounded-2xl bg-surface lg:block" />
          }
        >
          {params.then(({ slug }) => (
            <ViewTransition {...REVEAL_SIDE}>
              <ProductTopics slug={slug} />
            </ViewTransition>
          ))}
        </Suspense>
        <div className="min-w-0 flex-1">
          <Suspense
            fallback={
              <div className="p-8">
                <Loading />
              </div>
            }
          >
            <ViewTransition {...REVEAL}>{children}</ViewTransition>
          </Suspense>
        </div>
        <Suspense>
          {params.then(({ slug }) => (
            <ProductNovi slug={slug} />
          ))}
        </Suspense>
      </div>
    </ViewTransition>
  );
}

async function ProductTopics({ slug }: { slug: string }) {
  const user = await requireUser();
  const outline = await getOutline(slug, user.id);
  if (!outline || outline.courses.length === 0) return null;
  // A finished training with its certificate: Apex brings the certificate down after the roll.
  const lessons = lessonsIn(outline.courses);
  const certified =
    lessons.length > 0 &&
    lessons.every((l) => l.completed) &&
    (await db.certificate.findUnique({
      where: { userId_productId: { userId: user.id, productId: outline.id } },
      select: { id: true },
    })) !== null;
  return (
    <>
      <Topics outline={outline} roll />
      {certified && <CertificateCheer training={outline.name} />}
    </>
  );
}

/** NOVI, for questions about this product only. */
async function ProductNovi({ slug }: { slug: string }) {
  const user = await requireUser();
  const outline = await getOutline(slug, user.id);
  if (!outline || outline.courses.length === 0) return null;
  return (
    <Novi
      name={firstName(user.name)}
      naturalVoice={hasVoice()}
      product={{ slug, name: outline.name }}
      topics={await suggestTopics(user.id, outline.id)}
      vocabulary={[
        outline.name,
        ...outline.courses.map((c) => c.title),
        ...lessonsIn(outline.courses).map((l) => l.title),
        "open start next topic lesson",
      ]}
    />
  );
}
