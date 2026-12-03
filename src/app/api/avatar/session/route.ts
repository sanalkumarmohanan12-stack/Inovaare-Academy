import { z } from "zod";
import { getLessonForLearner } from "@/lib/courses";
import { db } from "@/lib/db";
import { createSessionToken, getLiveAvatarConfig } from "@/lib/liveavatar";
import { getUser } from "@/lib/session";

const bodySchema = z.object({ lessonId: z.string().min(1) });
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (status: number, error: string) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return fail(401, "Sign in to start a live session.");

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "lessonId is required.");

  const lesson = await getLessonForLearner(body.data.lessonId, user.id);
  if (!lesson) return fail(404, "Lesson not found.");

  const config = getLiveAvatarConfig();
  if (!config) return fail(503, "The live instructor isn't set up yet.");

  const recent = await db.avatarSession.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
  });
  if (recent >= config.maxSessionsPerDay) {
    return fail(
      429,
      "You've reached today's limit for live sessions. You can keep reading the lesson.",
    );
  }

  try {
    const { sessionId, token } = await createSessionToken(config, lesson);
    await db.avatarSession.create({
      data: {
        userId: user.id,
        lessonId: lesson.id,
        externalId: sessionId,
        sandbox: config.sandbox,
      },
    });
    return Response.json({ token });
  } catch (error) {
    console.error("Could not create a LiveAvatar session:", error);
    return fail(502, "The instructor couldn't join. Please try again.");
  }
}
