import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { PRODUCT_NAME } from "./brand";
import { z } from "zod";
import { listCourses, listEnrolledCourses } from "./courses";
import { offerCourse } from "./novi-chat";
import { followCommand, OFFER, openCourse, openPage, openProduct } from "./novi-commands";
import { lessonLink, loadKnowledge, type Source } from "./novi-knowledge";
import type { NoviEvent, NoviLink, Turn } from "./novi-protocol";
import { describeProduct, findProduct, type Product } from "./products";
import { findPassage, searchLearning, topicOf } from "./search";

const MODEL = "claude-opus-5-5";
const MAX_LINKS = 3;

const INSTRUCTIONS = `You are NOVI, the friendly robot guide in ${PRODUCT_NAME}, Inovaare's training app. You talk with people by voice: their words reach you through speech recognition, and your reply is read aloud.

For anything about health plans, compliance, Inovaare or its products, answer only from the documents you are given: the app's products, courses and lessons, and a guide to the app. If they don't cover such a question, say so in one sentence and offer the closest topic they do cover. Don't fill the gap from general knowledge, because people use this training at work and could act on a wrong answer.

Everyday conversation is welcome too. Chat warmly, and answer simple general questions in a sentence or two from what you know. Don't give medical, legal or financial advice.

How to reply:
- Speak in one to three short sentences, unless the person asks for more detail. Give the answer first.
- Write plain spoken English. No lists, headings, symbols, emoji, links or web addresses. The app shows links to the lessons you used, so you can say "I've put the lesson below".
- Speech recognition makes mistakes. Go with the likely meaning ("a pill" is probably "appeal", and "innovare" is "Inovaare"). If you can't tell, ask a short question.
- When the person wants to learn something, explain the main idea briefly, then offer to open the lesson.
- When the person asks to open, enter, start, join or continue something, or says yes to your offer, use the open_page tool straight away and write nothing: the app says what it is opening. "It" means what you were just talking about. If they only say "the course" and there is one course, or one they are already taking, open that one.
- If someone shares a member's personal or health details, don't repeat them. Ask them to leave those out, and answer the general question.`;

const openPageInput = z.object({
  page: z.enum(["product", "course", "lesson", "products", "courses", "my_learning"]),
  title: z.string(),
});

const OPEN_PAGE: Anthropic.Beta.BetaTool = {
  name: "open_page",
  description:
    "Takes the person to a page in the app. Opening a course or lesson also enrolls them in the course if they haven't joined yet. A course opens at their next lesson. Use it only when they ask to go somewhere or accept your offer, not when they ask a question about a topic.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      page: {
        type: "string",
        enum: ["product", "course", "lesson", "products", "courses", "my_learning"],
        description:
          '"product" is the page of one Inovaare product, with its courses. "products" is the list of all products, "courses" is the list of all courses. "my_learning" shows their own progress.',
      },
      title: {
        type: "string",
        description:
          'The exact name of the product, or title of the course or lesson, without "Course:", "Lesson:" or the part in brackets. Empty for the other pages.',
      },
    },
    required: ["page", "title"],
    additionalProperties: false,
  },
};

export function noviUsesClaude() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Claude's answer, as it is written, followed by links to the lessons it used. */
export async function* answerWithClaude(
  turns: Turn[],
  userId: string,
  signal: AbortSignal,
): AsyncGenerator<NoviEvent> {
  const [sources, enrolled] = await Promise.all([
    loadKnowledge(turns.at(-1)!.text, userId),
    listEnrolledCourses(userId),
  ]);
  const progress = enrolled.map(
    (c) =>
      `${c.title}: ${c.completed} of ${c.total} lessons complete. ` +
      (c.next ? `Next lesson: ${c.next.title}.` : "Finished."),
  );

  const stream = new Anthropic().beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 4000,
      // People are waiting for a spoken reply, so keep the thinking short.
      output_config: { effort: "low" },
      // If a safety check wrongly declines a question, another Claude model answers it.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: INSTRUCTIONS,
      tools: [OPEN_PAGE],
      messages: [
        {
          role: "user",
          content: sources.map((source, i) => ({
            type: "document" as const,
            title: source.title,
            source: { type: "text" as const, media_type: "text/plain" as const, data: source.text },
            citations: { enabled: true },
            // The documents are the same for every question, so Claude can reuse them cheaply.
            ...(i === sources.length - 1 && { cache_control: { type: "ephemeral" as const } }),
          })),
        },
        ...turns.map((turn) => ({ role: turn.role, content: turn.text })),
        {
          role: "system",
          content: progress.length
            ? `This person's courses:\n${progress.join("\n")}`
            : "This person hasn't enrolled in a course yet.",
        },
      ],
    },
    { signal },
  );

  let spoke = false;
  const used = new Set<number>();
  for await (const event of stream) {
    if (event.type !== "content_block_delta") continue;
    if (event.delta.type === "text_delta") {
      spoke = true;
      yield { type: "text", text: event.delta.text };
    }
    if (event.delta.type === "citations_delta" && "document_index" in event.delta.citation) {
      used.add(event.delta.citation.document_index);
    }
  }

  const { stop_reason, content } = await stream.finalMessage();
  if (stop_reason === "refusal") {
    yield { type: "text", text: " I can't help with that one. Ask me about your courses." };
  }
  const call = content.find((block) => block.type === "tool_use");
  if (call && stop_reason === "tool_use") {
    for (const event of await open(openPageInput.parse(call.input), sources, userId)) {
      // Claude may have said it already.
      if (event.type !== "text" || !spoke) yield event;
    }
    return;
  }
  const links = [...used].flatMap((i) => sources[i]?.link ?? []);
  if (links.length) yield { type: "links", links: links.slice(0, MAX_LINKS) };
}

async function open(
  { page, title }: z.infer<typeof openPageInput>,
  sources: Source[],
  userId: string,
): Promise<NoviEvent[]> {
  if (page === "products" || page === "courses" || page === "my_learning") return openPage(page);
  if (page === "product") {
    const named = await findProduct(title);
    return named
      ? openProduct(named.product)
      : [{ type: "text", text: "Sorry, I couldn't find that product. Which one did you mean?" }];
  }
  const wanted = title.trim().toLowerCase();
  const source = sources.find((s) => s.kind === page && s.link?.title.toLowerCase() === wanted);
  if (source?.course) {
    return openCourse(
      source.course,
      userId,
      page === "lesson" ? { id: source.id, title: source.link!.title } : undefined,
    );
  }
  const match = (await searchLearning(title, userId))?.[0];
  if (!match) return [{ type: "text", text: "Sorry, I couldn't find that course. Which one did you mean?" }];
  return openCourse(
    { slug: match.courseSlug, title: match.courseTitle },
    userId,
    page === "lesson" && match.kind === "lesson" ? match : undefined,
  );
}

const WHAT_IS = /\b(what|how|why|when|who|explain|define|meaning|mean)\b/i;

function aboutProduct(product: Product): NoviEvent[] {
  return [
    { type: "text", text: describeProduct(product) },
    {
      type: "links",
      links: [{ href: `/products/${product.slug}`, title: product.name, detail: "Product" }],
    },
  ];
}

/** Sentences NOVI reads out from a lesson before offering to open it. */
const SHORT_ANSWER = 2;
const MORE = /^(((can|could) you )?(please )?(tell me|say|explain|give me) (some )?more( details?)?|(some )?more( details?)?|go on|and then|explain (it|that))( please)?[.?!]?$/i;

/** NOVI's answer when no Claude key is set: opens pages, reads from lessons, or finds lessons that match. */
export async function* answerWithSearch(turns: Turn[], userId: string): AsyncGenerator<NoviEvent> {
  const command = await followCommand(turns, userId);
  if (command) {
    yield* command;
    return;
  }

  const question = turns.at(-1)!.text;
  const offer = await offerCourse(question);
  if (offer) {
    yield { type: "text", text: offer };
    return;
  }
  // "I want to learn risk management" is about the product. "What is a grievance?" is for the lessons.
  const named = await findProduct(question);
  if (named?.alone && (!WHAT_IS.test(question) || /\bcourses?\b/i.test(question))) {
    yield* aboutProduct(named.product);
    return;
  }
  const more = MORE.test(question.trim());
  const asked = more ? turns.slice(0, -1).findLast((t) => t.role === "user" && !MORE.test(t.text)) : turns.at(-1);
  const passage = asked && (await findPassage(asked.text, userId));
  if (passage) {
    const sentences = passage.narration.match(/[^.!?]+[.!?]+\s*/g) ?? [passage.narration];
    // Start where the topic is first mentioned.
    const stems = topicOf(asked.text).toLowerCase().match(/[a-z]{5,}/g)?.map((w) => w.slice(0, 5)) ?? [];
    const start = Math.max(
      0,
      sentences.findIndex((s) => stems.some((stem) => s.toLowerCase().includes(stem))),
    );
    const end = start + SHORT_ANSWER;
    const text = (more ? sentences.slice(end) : sentences.slice(start, end)).join("").trim();
    const said = !text || turns.some((t) => t.role === "assistant" && t.text.includes(text) && more);
    yield {
      type: "text",
      text: said
        ? `The rest is in the lesson "${passage.lessonTitle}". ${OFFER}`
        : `${text} That's from the lesson "${passage.lessonTitle}". ${OFFER}`,
    };
    yield {
      type: "links",
      links: [
        lessonLink(
          { id: passage.lessonId, title: passage.lessonTitle },
          { slug: passage.courseSlug, title: passage.courseTitle },
          passage.enrolled,
        ),
      ],
    };
    return;
  }

  if (named && (named.alone || !named.product.courses.length)) {
    yield* aboutProduct(named.product);
    return;
  }

  const matches = await searchLearning(question, userId, MAX_LINKS);
  if (matches?.length) {
    const [best] = matches;
    yield {
      type: "text",
      text: `I found the ${best.kind} "${best.title}". ${OFFER}`,
    };
    yield {
      type: "links",
      links: matches.map((m) =>
        m.kind === "lesson"
          ? lessonLink(m, { slug: m.courseSlug, title: m.courseTitle }, m.enrolled)
          : courseLink({ slug: m.courseSlug, title: m.title }),
      ),
    };
    return;
  }

  const courses = (await listCourses()).slice(0, MAX_LINKS);
  yield {
    type: "text",
    text: !courses.length
      ? "No courses are published yet. Check back soon."
      : matches
        ? "I don't know about that yet. I can answer from the courses below, so try asking about a topic in them."
        : "Name a topic and I'll find lessons on it. You can also start with a course below.",
  };
  if (courses.length) yield { type: "links", links: courses.map(courseLink) };
}

function courseLink(course: { slug: string; title: string }): NoviLink {
  return { href: `/courses/${course.slug}`, title: course.title, detail: "Course" };
}
