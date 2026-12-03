import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { PRODUCT_NAME } from "./brand";
import { listCourses, listEnrolledCourses } from "./courses";
import { lessonLink, loadKnowledge } from "./novi-knowledge";
import type { NoviEvent, NoviLink, Turn } from "./novi-protocol";
import { searchLearning } from "./search";

const MODEL = "claude-opus-5-5";
const MAX_LINKS = 3;

const INSTRUCTIONS = `You are NOVI, the friendly robot guide in ${PRODUCT_NAME}, Inovaare's training app. You talk with people by voice: their words reach you through speech recognition, and your reply is read aloud.

Answer from the documents you are given: the app's courses and lessons, and a guide to the app. They are the only source for facts about health plans, compliance, Inovaare and its products. If they don't cover a question, say so in one sentence and offer the closest topic they do cover. Don't fill the gap from general knowledge, because people use this training at work and could act on a wrong answer.

How to reply:
- Speak in one to three short sentences, unless the person asks for more detail. Give the answer first.
- Write plain spoken English. No lists, headings, symbols, emoji, links or web addresses. The app shows links to the lessons you used, so you can say "I've put the lesson below".
- Speech recognition makes mistakes. Go with the likely meaning ("a pill" is probably "appeal"). If you can't tell, ask a short question.
- When the person wants to learn something, explain the main idea briefly, then suggest the lesson.
- If someone shares a member's personal or health details, don't repeat them. Ask them to leave those out, and answer the general question.`;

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

  const used = new Set<number>();
  for await (const event of stream) {
    if (event.type !== "content_block_delta") continue;
    if (event.delta.type === "text_delta") yield { type: "text", text: event.delta.text };
    if (event.delta.type === "citations_delta" && "document_index" in event.delta.citation) {
      used.add(event.delta.citation.document_index);
    }
  }

  const { stop_reason } = await stream.finalMessage();
  if (stop_reason === "refusal") {
    yield { type: "text", text: " I can't help with that one. Ask me about your courses." };
  }
  const links = [...used].flatMap((i) => sources[i]?.link ?? []);
  if (links.length) yield { type: "links", links: links.slice(0, MAX_LINKS) };
}

/** NOVI's answer when no Claude key is set: lessons and courses that match the words. */
export async function* answerWithSearch(question: string, userId: string): AsyncGenerator<NoviEvent> {
  const matches = await searchLearning(question, userId, MAX_LINKS);
  if (matches?.length) {
    const [best] = matches;
    yield {
      type: "text",
      text: `The best match is the ${best.kind} "${best.title}". I've put ${
        matches.length > 1 ? "it below, with others you might like" : "it below"
      }.`,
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
        ? "I couldn't find a lesson on that yet. Try different words, or look at the courses below."
        : "Name a topic and I'll find lessons on it. You can also start with a course below.",
  };
  if (courses.length) yield { type: "links", links: courses.map(courseLink) };
}

function courseLink(course: { slug: string; title: string }): NoviLink {
  return { href: `/courses/${course.slug}`, title: course.title, detail: "Course" };
}
