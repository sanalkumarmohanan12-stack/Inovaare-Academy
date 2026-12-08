import {
  certificatePdf,
  fileNameOf,
  getCertificate,
  pdfResponse,
  toData,
} from "@/lib/certificates";
import { getUser } from "@/lib/session";

/** A learner's certificate as a PDF, for them or an admin. */
export async function GET(_: Request, { params }: RouteContext<"/api/certificates/[id]">) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const { id } = await params;
  const certificate = await getCertificate(id, user);
  if (!certificate) return new Response(null, { status: 404 });
  const data = toData(certificate);
  return pdfResponse(await certificatePdf(data), fileNameOf(data));
}
