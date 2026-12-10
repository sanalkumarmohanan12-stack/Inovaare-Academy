import { z } from "zod";
import { db } from "@/lib/db";
import { answerWithClaude, answerWithSearch, noviUsesClaude } from "@/lib/novi";
import { firstName } from "@/lib/first-name";
import { smallTalk } from "@/lib/novi-chat";
import { MAX_QUESTION, MAX_TURN_LENGTH, MAX_TURNS, type NoviEvent } from "@/lib/novi-protocol";
import { loadScope } from "@/lib/novi-scope";
import { getUser } from "@/lib/session";

const DAY_MS = 24 * 60 * 60 * 1000;

const bodySchema = z.object({
  timeZone: z.string().max(60).optional(),
  /** The product whose training they are in, and the topic on the screen. */
  product: z.string().max(100).optional(),
  lesson: z.string().max(100).optional(),
  turns: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(MAX_TURN_LENGTH),
      }),
    )
    .min(1)
    .max(MAX_TURNS)
    .refine((turns) => {
      const last = turns.at(-1);
      return last?.role === "user" && last.text.length <= MAX_QUESTION;
    }),
});

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function* replay(events: NoviEvent[]) {
  yield* events;
}

/** Streams the twins' answer, so that the browser can start speaking before it is complete. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return fail(401, "Sign in to talk to Ally and Apex.");

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "I didn't get that. Try a shorter question.");
  const { turns, timeZone, product, lesson } = body.data;
  const scope = product !== undefined ? await loadScope(product, lesson) : null;
  if (product !== undefined && !scope) return fail(404, "I can't find this product any more.");
  const person = { id: user.id, name: firstName(user.name), timeZone, scope };

  // Everyday talk gets an instant reply and doesn't use up the daily limit.
  const chat = await smallTalk(turns, person);
  const claude = !chat && noviUsesClaude();
  if (claude) {
    const limit = Number(process.env.NOVI_MAX_QUESTIONS_PER_DAY) || 100;
    const asked = await db.noviQuestion.count({
      where: { userId: user.id, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
    });
    if (asked >= limit) {
      return fail(429, "You've reached today's question limit. You can still browse the courses.");
    }
    await db.noviQuestion.create({ data: { userId: user.id } });
  }

  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort());
  const events = chat
    ? replay(chat)
    : claude
      ? answerWithClaude(turns, person, stop.signal)
      : answerWithSearch(turns, person);

  const encoder = new TextEncoder();
  const line = (event: NoviEvent) => encoder.encode(JSON.stringify(event) + "\n");
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      // The answer may still be arriving after the person left; the stream is shut by then.
      const send = (write: () => void) => {
        if (stop.signal.aborted) return;
        try {
          write();
        } catch {
          stop.abort();
        }
      };
      try {
        const { value, done } = await events.next();
        if (done) send(() => controller.close());
        else send(() => controller.enqueue(line(value)));
      } catch (error) {
        if (stop.signal.aborted) return;
        console.error("The twins could not answer:", error);
        send(() => controller.enqueue(line({ type: "failed" })));
        send(() => controller.close());
      }
    },
    // The person interrupted NOVI or left the page. Stop paying for the rest of the answer.
    cancel: () => stop.abort(),
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
  });
}
