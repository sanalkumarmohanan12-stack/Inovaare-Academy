import { requireAdmin } from "@/lib/session";
import { GUIDEFLOW_MAX_MB, GuideflowError, startGuideflow } from "@/lib/studio/guideflow";
import { getTraining } from "@/lib/studio/training";

const MB = 1024 * 1024;

/**
 * Makes a subsection of the Product Walkthrough from a walkthrough that Guideflow exported as HTML. The body is the file.
 * The pictures are kept at once; Claude writes the steps in the worker, and the page puts them in the draft.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/trainings/[id]/guideflow">,
) {
  const user = await requireAdmin();
  // Another website can't send this type with the admin's cookies.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return new Response(null, { status: 415 });
  }
  const { id } = await params;
  const training = await getTraining({ id });
  if (!training) return new Response(null, { status: 404 });

  const refuse = (message: string) => Response.json({ error: message }, { status: 400 });
  const tooLarge = `This file is larger than ${GUIDEFLOW_MAX_MB} MB.`;
  if (Number(request.headers.get("content-length")) > GUIDEFLOW_MAX_MB * MB)
    return refuse(tooLarge);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader!.read()) {
    size += next.value.length;
    if (size > GUIDEFLOW_MAX_MB * MB) return refuse(tooLarge);
    parts.push(next.value);
  }
  try {
    const problem = await startGuideflow(training, Buffer.concat(parts).toString("utf8"), user.id);
    return problem ? refuse(problem) : Response.json({ ok: true });
  } catch (error) {
    if (error instanceof GuideflowError) return refuse(error.message);
    console.error("Guideflow import refused:", error);
    return refuse("This file couldn't be read. Use the HTML file that Guideflow downloads.");
  }
}
