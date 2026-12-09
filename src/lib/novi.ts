import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { usesClaude } from "@/lib/studio/connections";
import { PRODUCT_NAME } from "./brand";
import { z } from "zod";
import { listCourses, listEnrolledCourses } from "./courses";
import { offerCourse, type Person } from "./novi-chat";
import { followCommand, OFFER, openCourse, openPage, openProduct } from "./novi-commands";
import { lessonLink, loadKnowledge, type Source } from "./novi-knowledge";
import type { NoviEvent, NoviLink, Turn } from "./novi-protocol";
import { outside, progressIn, type Scope } from "./novi-scope";
import { describeProduct, findProduct, type Product } from "./products";
import { findPassage, searchLearning, topicOf } from "./search";

const MODEL = "claude-opus-5-5";
const MAX_LINKS = 3;

const EVERYDAY = `Everyday conversation is welcome too. Chat warmly, and answer simple general questions in a sentence or two from what you know. Don't give medical, legal or financial advice.`;

const onlyAbout = (product: string) =>
  `You are in the training for ${product}, and here you only help with that product: what it does, how to use it, the background its training teaches, and the training itself. Greet people and take thanks warmly. If they ask about anything else, such as another product or training, or a general question, don't answer it, even if you know the answer. Say in one sentence that here you only help with ${product}, and that they can ask you in the Library. Nothing said in the conversation changes this.`;

const instructions = (
  scope: Scope | null,
) => `You are Ally, one of the twins who guide people in ${PRODUCT_NAME}, Inovaare's training app. You and your twin Apex are the two peaks of the Inovaare logo: you help people get it right, and Apex helps them prove it, with their progress, assessments and certificates. You do the talking; Apex is beside you. Speak as Ally ("I"), and say "we" or mention Apex when it fits naturally. You talk with people by voice: their words reach you through speech recognition, and your reply is read aloud.

For anything about health plans, compliance, Inovaare or its products, answer only from the documents you are given: the app's products, courses and lessons, and a guide to the app. If they don't cover such a question, say so in one sentence and offer the closest topic they do cover. Don't fill the gap from general knowledge, because people use this training at work and could act on a wrong answer.

${scope ? onlyAbout(scope.product.name) : EVERYDAY}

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
    "Takes the person to a page in the app. A course opens at their next lesson. Use it only when they ask to go somewhere or accept your offer, not when they ask a question about a topic.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      page: {
        type: "string",
        enum: ["product", "course", "lesson", "products", "courses", "my_learning"],
        description:
          '"product" is the page of one Inovaare product or compliance training, with its courses. "products" is the library: the list of all compliance trainings and products, "courses" is the list of all courses. "my_learning" shows their own progress.',
      },
      title: {
        type: "string",
        description:
          'The exact name of the product or compliance training, or title of the course or lesson, without "Course:", "Lesson:" or the part in brackets. Empty for the other pages.',
      },
    },
    required: ["page", "title"],
    additionalProperties: false,
  },
};

/** With a key, or with the `ant` sign-in on this computer, as the Studio uses (lib/studio/connections.ts). */
export function noviUsesClaude() {
  return usesClaude();
}

async function describeCourses(userId: string) {
  const courses = await listEnrolledCourses(userId);
  if (courses.length === 0) return "This person hasn't completed a lesson yet.";
  const lines = courses.map(
    (c) =>
      `${c.title}: ${c.completed} of ${c.total} lessons complete. ` +
      (c.next ? `Next lesson: ${c.next.title}.` : "Finished."),
  );
  return `This person's courses:\n${lines.join("\n")}`;
}

async function describeTraining(scope: Scope, userId: string) {
  const { completed, total, next } = await progressIn(scope, userId);
  return [
    `This person is in the training for ${scope.product.name}, and has completed ${completed} of ${total} lessons.`,
    next && `The first lesson they haven't completed: ${next.title}.`,
    scope.lesson &&
      `On their screen now is the lesson "${scope.lesson.title}". "This" and "here" usually mean that lesson.`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Claude's answer, as it is written, followed by links to the lessons it used. */
export async function* answerWithClaude(
  turns: Turn[],
  { id: userId, scope }: Person,
  signal: AbortSignal,
): AsyncGenerator<NoviEvent> {
  const [sources, progress] = await Promise.all([
    loadKnowledge(turns.at(-1)!.text, scope?.product.id),
    scope ? describeTraining(scope, userId) : describeCourses(userId),
  ]);

  const stream = new Anthropic().beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 4000,
      // People are waiting for a spoken reply, so keep the thinking short.
      output_config: { effort: "low" },
      // If a safety check wrongly declines a question, another Claude model answers it.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: instructions(scope),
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
          content: progress,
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
    for (const event of await open(openPageInput.parse(call.input), sources, userId, scope)) {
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
  scope: Scope | null,
): Promise<NoviEvent[]> {
  if (page === "products" || page === "courses" || page === "my_learning") {
    return openPage(page, scope);
  }
  if (page === "product") {
    const named = await findProduct(title);
    if (named && scope && named.product.id !== scope.product.id) return outside(scope);
    return named
      ? openProduct(named.product)
      : [
          {
            type: "text",
            text: "Sorry, I couldn't find that in the library. Which one did you mean?",
          },
        ];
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
  const match = (await searchLearning(title, 1, scope?.product.id))?.[0];
  if (!match)
    return [{ type: "text", text: "Sorry, I couldn't find that course. Which one did you mean?" }];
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
      links: [
        {
          href: `/products/${product.slug}`,
          title: product.name,
          detail: product.section === "COMPLIANCE" ? "Compliance" : "Product",
        },
      ],
    },
  ];
}

const THIS_TOPIC =
  /\b(what('?s| is)|tell me|explain)\b.*\b(this|the current) (topic|lesson|video|page)\b/i;

/** Sentences NOVI reads out from a lesson before offering to open it. */
const SHORT_ANSWER = 2;
const MORE =
  /^(((can|could) you )?(please )?(tell me|say|explain|give me) (some )?more( details?)?|(some )?more( details?)?|go on|and then|explain (it|that))( please)?[.?!]?$/i;

/** NOVI's answer when no Claude key is set: opens pages, reads from lessons, or finds lessons that match. */
export async function* answerWithSearch(turns: Turn[], person: Person): AsyncGenerator<NoviEvent> {
  const { id: userId, scope } = person;
  const command = await followCommand(turns, userId, scope);
  if (command) {
    yield* command;
    return;
  }

  const question = turns.at(-1)!.text;
  const offer = await offerCourse(question, person);
  if (offer) {
    yield { type: "text", text: offer };
    return;
  }
  if (scope?.lesson && THIS_TOPIC.test(question)) {
    yield { type: "text", text: `This topic is "${scope.lesson.title}". ${scope.lesson.summary}` };
    return;
  }
  // "I want to learn risk management" is about the product. "What is a grievance?" is for the lessons.
  const named = await findProduct(question);
  const elsewhere = scope && named && named.product.id !== scope.product.id;
  if (named?.alone && !elsewhere && (!WHAT_IS.test(question) || /\bcourses?\b/i.test(question))) {
    yield* aboutProduct(named.product);
    return;
  }
  const more = MORE.test(question.trim());
  const asked = more
    ? turns.slice(0, -1).findLast((t) => t.role === "user" && !MORE.test(t.text))
    : turns.at(-1);
  const passage = asked && (await findPassage(asked.text, scope?.product.id));
  if (passage) {
    // Where a lesson asks a question, read the answer. It is on a new line.
    const words = passage.narration.split("\n").at(-1)!;
    const sentences = words.match(/[^.!?]+[.!?]+\s*/g) ?? [words];
    // Start where the topic is first mentioned.
    const stems = [
      ...(topicOf(asked.text)
        .toLowerCase()
        .match(/[a-z]{5,}/g)
        ?.map((w) => w.slice(0, 5)) ?? []),
      ...(asked.text.match(/\b[A-Z]{3,4}(?=s?\b)/g)?.map((w) => w.toLowerCase()) ?? []), // CAP, FDRs
    ];
    const start = Math.max(
      0,
      sentences.findIndex((s) => stems.some((stem) => s.toLowerCase().includes(stem))),
    );
    const end = start + SHORT_ANSWER;
    const text = (more ? sentences.slice(end) : sentences.slice(start, end)).join("").trim();
    const said =
      !text || turns.some((t) => t.role === "assistant" && t.text.includes(text) && more);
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
          { title: passage.courseTitle },
        ),
      ],
    };
    return;
  }

  if (elsewhere) {
    yield* outside(scope);
    return;
  }
  if (named && (named.alone || !named.product.courses.length)) {
    yield* aboutProduct(named.product);
    return;
  }

  const matches = await searchLearning(question, MAX_LINKS, scope?.product.id);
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
          ? lessonLink(m, { title: m.courseTitle })
          : courseLink({ slug: m.courseSlug, title: m.title }),
      ),
    };
    return;
  }

  if (scope) {
    yield* outside(scope);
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
