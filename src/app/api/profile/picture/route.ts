import { db } from "@/lib/db";
import { saveAvatar } from "@/lib/media";
import { getUser } from "@/lib/session";

const MB = 1024 * 1024;

/** Keeps the signed-in user's new profile picture. The body is the picture itself. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  // Another website can't send this type with the user's cookies.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return new Response(null, { status: 415 });
  }
  const refuse = (error: string) => Response.json({ error }, { status: 400 });
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > 10 * MB) return refuse("This picture is larger than 10 MB.");
  try {
    const image = await saveAvatar(data);
    await db.user.update({ where: { id: user.id }, data: { image } });
    return Response.json({ image });
  } catch (error) {
    console.error("Profile picture refused:", error);
    return refuse("This file isn't a picture that can be used. Try a JPG or PNG.");
  }
}

/** Takes the profile picture away. Initials are shown instead. */
export async function DELETE(request: Request) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  await db.user.update({ where: { id: user.id }, data: { image: null } });
  return new Response(null, { status: 204 });
}
