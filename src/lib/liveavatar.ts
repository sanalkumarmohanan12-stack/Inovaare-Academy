import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { PRODUCT_NAME } from "./brand";
import { stepText, type LearnerLesson } from "./courses";
import { db } from "./db";

// HeyGen LiveAvatar, FULL mode: HeyGen runs speech-to-text, the LLM, the voice and the video.
// Docs: https://docs.liveavatar.com

const API_URL = "https://api.liveavatar.com";
/** "Wayne", the only avatar allowed in sandbox mode. */
const SANDBOX_AVATAR_ID = "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a";

/** An empty value in .env means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema);

const configSchema = z
  .object({
    LIVEAVATAR_API_KEY: z.string().min(1),
    LIVEAVATAR_SANDBOX: optional(z.enum(["true", "false"]).default("true")),
    LIVEAVATAR_AVATAR_ID: optional(z.uuid().optional()),
    LIVEAVATAR_VOICE_ID: optional(z.uuid().optional()),
    LIVEAVATAR_MAX_SESSION_SECONDS: optional(
      z.coerce.number().int().positive().default(900),
    ),
    LIVEAVATAR_MAX_SESSIONS_PER_DAY: optional(
      z.coerce.number().int().positive().default(20),
    ),
  })
  .transform((env) => ({
    apiKey: env.LIVEAVATAR_API_KEY,
    sandbox: env.LIVEAVATAR_SANDBOX === "true",
    avatarId: env.LIVEAVATAR_AVATAR_ID,
    voiceId: env.LIVEAVATAR_VOICE_ID,
    maxSessionSeconds: env.LIVEAVATAR_MAX_SESSION_SECONDS,
    maxSessionsPerDay: env.LIVEAVATAR_MAX_SESSIONS_PER_DAY,
  }));

export type LiveAvatarConfig = z.infer<typeof configSchema>;

/** Returns null when LiveAvatar isn't set up (or is set up wrongly, which is logged). */
export function getLiveAvatarConfig(): LiveAvatarConfig | null {
  if (!process.env.LIVEAVATAR_API_KEY) return null;
  const parsed = configSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid LiveAvatar settings:", z.prettifyError(parsed.error));
    return null;
  }
  return parsed.data;
}

async function post<T extends z.ZodType>(
  config: LiveAvatarConfig,
  path: string,
  body: object,
  data: T,
): Promise<z.infer<T>> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "X-API-KEY": config.apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(
      `LiveAvatar ${path} returned ${response.status}: ${await response.text()}`,
    );
  }
  const envelope = z.object({ data: z.unknown() }).parse(await response.json());
  return data.parse(envelope.data);
}

function buildContext(lesson: LearnerLesson) {
  const { course } = lesson.module;
  const { instructor } = course;
  const material = lesson.sections
    .filter((s) => s.kind !== "QUIZ") // The instructor shouldn't give the answers.
    .map((s, i) => `${i + 1}. ${stepText(s)}`)
    .join("\n\n");

  return {
    opening_text: `Hello, I'm ${instructor.name}, your instructor. Choose a step when you're ready, and ask me a question at any time.`,
    prompt: `You are ${instructor.name}, ${instructor.title} at ${PRODUCT_NAME}, a learning platform. You are an AI instructor; say so if asked.
${instructor.persona}

You are teaching the lesson "${lesson.title}" from the course "${course.title}".
The learner's screen shows each step of the lesson while you explain it. Between steps, the learner asks you questions.

How to answer:
- You are speaking aloud. Use two to four short sentences, with no lists, markdown or symbols.
- Base answers on the lesson material below. If it doesn't cover the question, say so and suggest asking their supervisor or the Inovaare Support Team. Never invent rules, deadlines or policy.
- If a question is unrelated to the course, briefly guide the learner back to the lesson.
- Never ask for patient or member information. If the learner starts to share any, ask them to stop.

Lesson material:
${material}`,
  };
}

/**
 * The context is the avatar's knowledge for one lesson. It is created in LiveAvatar on first
 * use and created again only when the lesson, course or instructor text changes.
 */
async function ensureContext(config: LiveAvatarConfig, lesson: LearnerLesson) {
  const context = buildContext(lesson);
  const hash = createHash("sha256").update(JSON.stringify(context)).digest("hex");
  if (lesson.liveAvatarContextId && lesson.liveAvatarContextHash === hash) {
    return lesson.liveAvatarContextId;
  }

  // Names are limited to 64 characters.
  const name = `academy-${lesson.id}-${hash.slice(0, 8)}`;
  const { id } = await post(
    config,
    "/v1/contexts",
    { name, ...context },
    z.object({ id: z.string() }),
  );
  await db.lesson.update({
    where: { id: lesson.id },
    data: { liveAvatarContextId: id, liveAvatarContextHash: hash },
  });
  return id;
}

/** Creates a short-lived token the browser uses to join a live session for this lesson. */
export async function createSessionToken(
  config: LiveAvatarConfig,
  lesson: LearnerLesson,
) {
  const { instructor } = lesson.module.course;
  const avatarId = config.sandbox
    ? SANDBOX_AVATAR_ID
    : (instructor.avatarId ?? config.avatarId);
  if (!avatarId) {
    throw new Error(
      "No avatar: set LIVEAVATAR_AVATAR_ID, or avatarId on the instructor, when sandbox is off.",
    );
  }

  const contextId = await ensureContext(config, lesson);
  const session = await post(
    config,
    "/v1/sessions/token",
    {
      mode: "FULL",
      avatar_id: avatarId,
      is_sandbox: config.sandbox,
      // Sandbox sessions have their own fixed limit.
      ...(!config.sandbox && { max_session_duration: config.maxSessionSeconds }),
      avatar_persona: {
        // Without a voice_id, LiveAvatar uses the avatar's default voice.
        voice_id: instructor.voiceId ?? config.voiceId,
        context_id: contextId,
        language: instructor.language,
      },
    },
    z.object({ session_id: z.string(), session_token: z.string() }),
  );
  return { sessionId: session.session_id, token: session.session_token };
}
