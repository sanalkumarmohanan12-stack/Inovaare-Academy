import { openMedia } from "@/lib/media";
import { getUser } from "@/lib/session";

/** A lesson's screenshot or recording, for anyone who is signed in. */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[name]">) {
  if (!(await getUser())) return new Response("Sign in to open this.", { status: 401 });

  const media = await openMedia((await ctx.params).name, request.headers.get("range"));
  if (!media) return new Response("Not found", { status: 404 });

  media.headers.set("x-content-type-options", "nosniff");
  // A name always means the same file. "private" keeps it out of shared caches.
  if (media.ok) media.headers.set("cache-control", "private, max-age=31536000, immutable");
  return media;
}
