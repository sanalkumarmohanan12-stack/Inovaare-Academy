import { saveScreenshot, saveVideo } from "@/lib/media";
import { requireAdmin } from "@/lib/session";

const MB = 1024 * 1024;
const LIMITS = { picture: 20 * MB, video: 300 * MB };

/** Keeps a screenshot or a video. The body is the file itself. */
export async function POST(request: Request) {
  await requireAdmin();
  // Another website can't send this type with the admin's cookies.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return new Response(null, { status: 415 });
  }
  const kind = new URL(request.url).searchParams.get("kind") === "video" ? "video" : "picture";
  const refuse = (message: string) => Response.json({ error: message }, { status: 400 });
  const tooLarge = `This file is larger than ${LIMITS[kind] / MB} MB.`;
  if (Number(request.headers.get("content-length")) > LIMITS[kind]) return refuse(tooLarge);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader!.read()) {
    const part = next.value;
    size += part.length;
    if (size > LIMITS[kind]) return refuse(tooLarge);
    parts.push(part);
  }
  const data = Buffer.concat(parts);
  try {
    if (kind === "video") return Response.json({ name: await saveVideo(data) });
    const { image, imageWidth, imageHeight } = await saveScreenshot(data);
    return Response.json({ name: image, width: imageWidth, height: imageHeight });
  } catch (error) {
    console.error("Upload refused:", error);
    return refuse(
      kind === "video" ? "This isn't an MP4 video." : "This isn't a picture that can be used.",
    );
  }
}
