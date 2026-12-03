import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { findMedia } from "@/lib/media";
import { getUser } from "@/lib/session";

/** A lesson's screenshot or recording, for anyone who is signed in. */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[name]">) {
  if (!(await getUser())) return new Response("Sign in to open this.", { status: 401 });

  const media = findMedia((await ctx.params).name);
  const size = media && (await stat(media.file).catch(() => null))?.size;
  if (!media || !size) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "content-type": media.type,
    "accept-ranges": "bytes",
    "x-content-type-options": "nosniff",
    // A name always means the same file. "private" keeps it out of shared caches.
    "cache-control": "private, max-age=31536000, immutable",
  });

  // Safari only plays audio from servers that can send part of a file.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  let start = 0;
  let end = size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), end);
    } else {
      start = Math.max(0, size - Number(range[2]));
    }
    if (start > end) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    }
    headers.set("content-range", `bytes ${start}-${end}/${size}`);
  }
  headers.set("content-length", String(end - start + 1));

  const file = Readable.toWeb(createReadStream(media.file, { start, end })) as ReadableStream;
  return new Response(file, { status: headers.has("content-range") ? 206 : 200, headers });
}
