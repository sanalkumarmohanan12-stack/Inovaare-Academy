import "server-only";
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { z } from "zod";
import { usesHeyGenPlan } from "./connections";

// HeyGen's API: https://developers.heygen.com. Only the worker and the admin page use it.
// It is paid in one of two ways:
// - an API key (HEYGEN_API_KEY) spends the API's own balance;
// - HEYGEN_CREDITS="plan" spends the credits of the HeyGen website's plan. HeyGen lets apps do that only through its
//   own command-line tool, after `heygen auth login --oauth` on the same computer. So it is for one computer, such as a
//   demo, and not for a hosted site.

const BASE = process.env.HEYGEN_API_URL || "https://api.heygen.com";

/** An error that is worth telling the author. */
export class StudioError extends Error {}

/** How our words are said. The keys are whole words, and the values are IPA. */
const SOUNDS = { Sanal: "/ˈsʌnʌl/", Inovaare: "/ˌɪnoʊˈvɛr/" };

/** Approved for Sanal: both hands stay apart, and nothing big. */
const MOTION =
  "Both hands stay apart and open in front of the waist, and never touch or clasp. Small, slow gestures close to the body. No pointing and no wide arms. A genuine smile.";

async function call<T>(
  method: "GET" | "POST",
  path: string,
  schema: z.ZodType<T>,
  body?: object,
  once?: string,
) {
  if (usesHeyGenPlan()) return callTool(method, path, schema, body, once);
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "x-api-key": process.env.HEYGEN_API_KEY!,
      ...(body && { "content-type": "application/json" }),
      ...(once && { "idempotency-key": once }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(method === "GET" ? 15_000 : 120_000),
  });
  const answer = await response.json().catch(() => null);
  if (!response.ok) {
    const { code, message } = answer?.error ?? {};
    console.error(`HeyGen ${path}: ${response.status} ${code} ${message}`);
    if (response.status === 401) throw new StudioError("HeyGen doesn't accept the API key.");
    if (response.status === 402)
      throw new StudioError("The HeyGen balance is empty. Add credit to it, and try again.");
    if (response.status === 429 || response.status >= 500)
      throw new Error(`HeyGen is busy (${response.status})`);
    throw new StudioError(`HeyGen says: ${message ?? response.status}`);
  }
  return z.object({ data: schema }).parse(answer).data;
}

/** The command of HeyGen's tool that does the same as a call to the API. */
function commandFor(method: "GET" | "POST", route: string) {
  if (method === "POST" && route === "/v3/models/audio/tts")
    return ["model", "audio", "tts", "create"];
  if (method === "POST" && route === "/v3/videos") return ["video", "create"];
  if (method === "GET" && route === "/v3/users/me") return ["user", "me", "get"];
  const video = method === "GET" && route.match(/^\/v3\/videos\/([^/]+)$/);
  if (video) return ["video", "get", decodeURIComponent(video[1])];
  throw new Error(`HeyGen's tool has no command for ${method} ${route}`);
}

/** The same as `call`, through HeyGen's tool, which spends the plan's credits. */
async function callTool<T>(
  method: "GET" | "POST",
  route: string,
  schema: z.ZodType<T>,
  body?: object,
  once?: string,
) {
  const tool = process.env.HEYGEN_CLI || path.join(homedir(), ".local", "bin", "heygen");
  const args = [
    ...commandFor(method, route),
    ...(body ? ["--data", JSON.stringify(body)] : []),
    ...(once ? ["--idempotency-key", once] : []),
  ];
  // The key would win over the sign-in, and spend the API's balance.
  const env: NodeJS.ProcessEnv = { ...process.env, HEYGEN_OUTPUT: "json" };
  delete env.HEYGEN_API_KEY;
  const { output, failed } = await new Promise<{ output: string; failed: boolean }>((done) =>
    execFile(
      /* turbopackIgnore: true */ tool,
      args,
      {
        env,
        timeout: method === "GET" ? 30_000 : 180_000,
        maxBuffer: 20 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error && "code" in error && error.code === "ENOENT") {
          return done({ output: "", failed: true });
        }
        done({ output: `${stdout}`.trim() || `${stderr}`.trim(), failed: !!error });
      },
    ),
  );
  const answer = (() => {
    try {
      return JSON.parse(output.slice(output.indexOf("{")));
    } catch {
      return null;
    }
  })();
  if (failed || !answer?.data) {
    if (!output) throw new StudioError("HeyGen's tool isn't installed on this computer.");
    const { code = "", message } = answer?.error ?? {};
    console.error(`HeyGen ${route}: ${code} ${message ?? output.slice(0, 300)}`);
    if (/auth|token|credential|login|unauthori|forbidden/i.test(code))
      throw new StudioError(
        "The HeyGen sign-in has ended. Run `heygen auth login --oauth` on this computer, and try again.",
      );
    if (/credit|balance|quota|payment/i.test(code))
      throw new StudioError("The HeyGen plan has no credits left. Add credits, and try again.");
    if (!code || /rate_limit|internal|unavailable|timeout|busy|in_progress/i.test(code))
      throw new Error(`HeyGen is busy (${code || "no answer"})`);
    throw new StudioError(`HeyGen says: ${message ?? code}`);
  }
  return z.object({ data: schema }).parse(answer).data;
}

const speechSchema = z.object({
  audio_url: z.url(),
  original_words: z
    .array(z.object({ text: z.string(), start_time: z.number(), end_time: z.number() }))
    .min(1),
});

/** Says something in the instructor's voice. */
export async function speak(text: string, calm = false) {
  const { audio_url, original_words } = await call("POST", "/v3/models/audio/tts", speechSchema, {
    voice_id: process.env.HEYGEN_VOICE_ID,
    text,
    output_format: { encoding: "mp3", sample_rate_hertz: 44100 },
    with_timestamps: true,
    pronunciation_dictionary: SOUNDS,
    // The face follows the voice, and an excited one looks forced.
    ...(calm && { expressiveness_boost: 0.4 }),
  });
  return {
    url: audio_url,
    words: original_words.map((w) => ({
      text: w.text,
      start: Math.round(w.start_time * 1000),
      end: Math.round(w.end_time * 1000),
    })),
  };
}

/** Starts a video of the instructor, and returns its ID. With the same `once`, it isn't made or paid for twice. */
export async function startVideo(audioUrl: string, title: string, once: string) {
  const { video_id } = await call(
    "POST",
    "/v3/videos",
    z.object({ video_id: z.string() }),
    {
      type: "avatar",
      avatar_id: process.env.HEYGEN_AVATAR_ID,
      audio_url: audioUrl,
      title,
      resolution: "1080p",
      aspect_ratio: "16:9",
      motion_prompt: MOTION,
      engine: {
        type: process.env.HEYGEN_ENGINE || "heygen-avatar-6-turbo",
        motion_expressiveness: "less",
        ...(process.env.HEYGEN_MOTION_LOOK_ID && {
          reference_look_id: process.env.HEYGEN_MOTION_LOOK_ID,
        }),
      },
    },
    once,
  );
  return video_id;
}

export const getVideo = (id: string) =>
  call(
    "GET",
    `/v3/videos/${encodeURIComponent(id)}`,
    z.object({
      status: z.string(),
      video_url: z.string().nullish(),
      duration: z.number().nullish(),
      failure_message: z.string().nullish(),
    }),
  );

export async function download(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) throw new Error(`Can't download from HeyGen: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const accountSchema = z.object({
  subscription: z
    .object({
      credits: z.object({
        premium_credits: z.object({ remaining: z.number().nullish() }).nullish(),
        add_on_credits: z.object({ remaining: z.number().nullish() }).nullish(),
      }),
    })
    .nullish(),
  wallet: z.object({ currency: z.string(), remaining_balance: z.number().nullish() }).nullish(),
  usage_based: z.object({ remaining_credits: z.number().nullish() }).nullish(),
});

/** Whether the key or sign-in works, and what is left to spend. Only for the admin page. */
export async function checkAccount(): Promise<
  { ok: true; balance: string | null } | { ok: false; problem: string }
> {
  try {
    const {
      wallet,
      usage_based: usage,
      subscription,
    } = await call("GET", "/v3/users/me", accountSchema);
    if (subscription) {
      const { premium_credits: plan, add_on_credits: extra } = subscription.credits;
      const credits = (plan?.remaining ?? 0) + (extra?.remaining ?? 0);
      return { ok: true, balance: `${credits} credits left on the plan` };
    }
    const amount = wallet?.remaining_balance;
    if (wallet && typeof amount === "number") {
      const left = wallet.currency === "usd" ? `$${amount.toFixed(2)}` : `${amount} credits`;
      return { ok: true, balance: `${left} left` };
    }
    if (typeof usage?.remaining_credits === "number") {
      return { ok: true, balance: `${usage.remaining_credits} credits left` };
    }
    return { ok: true, balance: null };
  } catch (error) {
    return {
      ok: false,
      problem: error instanceof StudioError ? error.message : "HeyGen can't be reached right now.",
    };
  }
}
