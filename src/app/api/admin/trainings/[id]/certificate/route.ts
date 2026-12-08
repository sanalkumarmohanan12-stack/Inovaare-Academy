import { certificatePdf, fileNameOf, pdfResponse } from "@/lib/certificates";
import { db } from "@/lib/db";
import { saveSignature } from "@/lib/media";
import { requireAdmin } from "@/lib/session";
import { getTraining } from "@/lib/studio/training";

const MB = 1024 * 1024;

/** The training's certificate as a PDF, with blanks for the learner's name, the date and the score. */
export async function GET(
  _: Request,
  { params }: RouteContext<"/api/admin/trainings/[id]/certificate">,
) {
  await requireAdmin();
  const training = await getTraining({ id: (await params).id });
  if (!training) return new Response(null, { status: 404 });
  const data = {
    id: null,
    learnerName: null,
    trainingName: training.product.name,
    issuedAt: null,
    score: null,
    signer: training.signer,
    signerTitle: training.signerTitle,
    signature: training.signature,
  };
  return pdfResponse(await certificatePdf(data), fileNameOf(data).replace(".pdf", " (sample).pdf"));
}

/** Keeps the signature for the training's certificates. The body is the picture itself. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/trainings/[id]/certificate">,
) {
  await requireAdmin();
  // Another website can't send this type with the admin's cookies.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return new Response(null, { status: 415 });
  }
  const refuse = (error: string) => Response.json({ error }, { status: 400 });
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > 10 * MB) return refuse("This picture is larger than 10 MB.");
  const training = await getTraining({ id: (await params).id });
  if (!training) return new Response(null, { status: 404 });
  try {
    const signature = await saveSignature(data);
    await db.training.update({ where: { id: training.id }, data: { signature } });
    return Response.json({ signature });
  } catch (error) {
    console.error("Signature refused:", error);
    return refuse("This isn't a picture of a signature that can be used.");
  }
}
