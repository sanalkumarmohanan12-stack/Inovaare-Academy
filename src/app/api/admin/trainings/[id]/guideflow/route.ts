import { requireAdmin } from "@/lib/session";
import {
  GUIDEFLOW_MAX_MB,
  GuideflowError,
  startGuideflow,
  type GuideflowSource,
} from "@/lib/studio/guideflow";
import { getTraining } from "@/lib/studio/training";

const MB = 1024 * 1024;

/**
 * Makes steps from a Guideflow walkthrough: a subsection of the Product Walkthrough, or with `?topic=` the steps of that
 * topic. The body is the HTML file that Guideflow exports, or JSON with the `link` to the walkthrough. The pictures are
 * kept at once; Claude writes the steps in the worker, and the page puts them in the draft.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/trainings/[id]/guideflow">,
) {
  const user = await requireAdmin();
  // Another website can't send these types with the admin's cookies.
  const type = request.headers.get("content-type");
  if (type !== "application/octet-stream" && type !== "application/json") {
    return new Response(null, { status: 415 });
  }
  const { id } = await params;
  const training = await getTraining({ id });
  if (!training) return new Response(null, { status: 404 });
  const topicId = new URL(request.url).searchParams.get("topic") ?? undefined;

  const refuse = (message: string) => Response.json({ error: message }, { status: 400 });
  let source: GuideflowSource;
  if (type === "application/json") {
    const link = await request
      .json()
      .then((body: { link?: unknown }) => body.link)
      .catch(() => null);
    if (typeof link !== "string" || link.length > 2000)
      return refuse("Paste the link to the walkthrough.");
    source = { link };
  } else {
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
    source = { html: Buffer.concat(parts).toString("utf8") };
  }
  try {
    const problem = await startGuideflow(training, source, user.id, topicId);
    return problem ? refuse(problem) : Response.json({ ok: true });
  } catch (error) {
    if (error instanceof GuideflowError) return refuse(error.message);
    console.error("Guideflow import refused:", error);
    return refuse(
      "html" in source
        ? "This file couldn't be read. Use the HTML file that Guideflow downloads."
        : "This walkthrough couldn't be read. Try again, or download it from Guideflow as HTML.",
    );
  }
}
