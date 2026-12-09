import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { hasVoice, MAX_SPOKEN, speakText } from "@/lib/voice";

const bodySchema = z.object({ text: z.string().trim().min(1).max(MAX_SPOKEN) });

/** Says something in the twins' voice. If this fails, the browser's own voice says it instead. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Sign in to hear Ally and Apex.", { status: 401 });
  if (!hasVoice()) return new Response("No voice is set up.", { status: 404 });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("That can't be spoken.", { status: 400 });
  const { text } = body.data;

  const key = { userId: user.id, day: new Date(new Date().toISOString().slice(0, 10)) };
  const { characters } = await db.noviSpeech.upsert({
    where: { userId_day: key },
    create: { ...key, characters: text.length },
    update: { characters: { increment: text.length } },
  });
  if (characters > (Number(process.env.NOVI_MAX_SPOKEN_CHARACTERS_PER_DAY) || 20_000)) {
    return new Response("That's all for today.", { status: 429 });
  }

  try {
    return new Response(await speakText(text, request.signal), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (!request.signal.aborted) console.error("The twins' voice failed:", error);
    return new Response("The voice isn't available.", { status: 502 });
  }
}
