import "server-only";
import { findCoursePage, listCourses, listEnrolledCourses } from "./courses";
import type { NoviEvent, Turn } from "./novi-protocol";
import { outside, progressIn, type Scope } from "./novi-scope";
import { findProduct, type Product } from "./products";
import { searchLearning, type Match } from "./search";

/** Ends an offer. "Yes" to it opens what was offered. */
export const OFFER = "Shall I open it?";

const QUESTION =
  /^(so |and |but |ok(ay)? |hey |hi |novi )*(what|which|how|when|where|why|who|is|are|does|do|did|should)\b/i;
const YES = /^(yes|yeah|yep|yup|sure|ok(ay)?|please|go ahead|do it|of course|absolutely|right)\b/i;
const ENTER =
  /\b(open|enter|start|begin|launch|join|enroll?|continue|resume|take|attend|go (back |in |on )?(in)?to|get (me )?(in)?to|bring up)\b/gi;
const SHOW = /\b(show|see|view|look at|browse|go to|take me to)\b/i;
const GO_TO_PRODUCTS =
  /^(please |can you |could you |i want to |i'd like to )*(show|see|view|look at|browse|open|list|go( back)? to|take me( back)? to)( me)?( all)?( of)?( the| your| my)? ((products?|compliance|library)( page| list| section| trainings?)?|home( page)?)( please)?[.!?]?$/i;
const NEXT_TOPIC =
  /^(please |can you |could you )*((open|go to|start|play|take me to|move to|show( me)?) )?(the )?next( (topic|lesson|one))?( please)?[.!?]?$/i;
const FILLER =
  /\b(me|my|can|could|would|you|will|let'?s|let|us|it|that|this|one|first|next|now|today|just|into|in|the|for|with|page|yes|yeah|ok(ay)?|go|back)\b/gi;

/**
 * Understands "open the appeals course", "start it" or "yes" without an AI. Returns null when the
 * person is asking about something instead of asking to go somewhere.
 */
export async function followCommand(
  turns: Turn[],
  userId: string,
  scope: Scope | null,
): Promise<NoviEvent[] | null> {
  const productId = scope?.product.id;
  const said = turns.at(-1)!.text.trim().replace(/’/g, "'");
  const offered = turns.at(-2)?.text.endsWith(OFFER) ?? false;
  if (offered && /^(no|nope|not)\b/i.test(said) && said.split(/\s+/).length <= 3) {
    return [{ type: "text", text: "No problem. What would you like to learn instead?" }];
  }
  if (GO_TO_PRODUCTS.test(said)) return openPage("products", scope);
  if (scope && NEXT_TOPIC.test(said)) return openNext(scope, userId, true);
  const named = await findProduct(said);
  if (named && !QUESTION.test(said) && (said.search(ENTER) !== -1 || SHOW.test(said))) {
    const { product, alone } = named;
    const [course] = product.courses;
    if (scope && alone && product.id !== productId) return outside(scope);
    if (scope && alone) return openNext(scope, userId);
    if (!course && !scope) return openProduct(product);
    if (course && alone) {
      return product.courses.length === 1 && /\bcourse\b/i.test(said)
        ? openCourse(course, userId)
        : openProduct(product);
    }
  }
  const browsing = /\b(show|see|list|look at|browse)\b.*\bcourses[.!?]?$/i.test(said);
  if (browsing && !topicOf(said.replace(/\b(i|show|see|look at|browse|want|to|like)\b/gi, " "))) {
    return openPage("courses", scope);
  }
  const agrees = offered && YES.test(said);
  if (!agrees && (QUESTION.test(said) || said.search(ENTER) === -1)) return null;

  if (/\bmy (learning|courses|progress)\b/i.test(said)) return openPage("my_learning", scope);
  if (/\b(all|the|list of)?\s*courses( page| list)?[.!]?$/i.test(said) && !topicOf(said)) {
    return openPage("courses", scope);
  }

  const wantsCourse = /\bcourse\b/i.test(said);
  const matches = topicOf(said) ? await searchLearning(topicOf(said), 4, productId) : null;
  if (matches?.length) return openMatch(matches, wantsCourse, userId);
  if (matches && !agrees) return null; // They named something we don't have. Search will say so.

  // "Open it": the last lesson or course NOVI mentioned.
  for (const turn of turns.slice(0, -1).reverse()) {
    const title =
      turn.role === "assistant" && turn.text.match(/\b(?:lesson|course|topic) "([^"]+)"/)?.[1];
    const mentioned = title && (await searchLearning(title, 4, productId));
    if (mentioned && mentioned.length) return openMatch(mentioned, wantsCourse, userId);
  }

  if (scope) return openNext(scope, userId);
  const current = (await listEnrolledCourses(userId)).find((c) => c.next);
  const courses = await listCourses();
  const only = current ?? (courses.length === 1 ? courses[0] : null);
  if (only) return openCourse(only, userId);
  return [
    {
      type: "text",
      text: courses.length
        ? "Which course would you like to open?"
        : "No courses are published yet. Check back soon.",
    },
  ];
}

const topicOf = (text: string) =>
  text
    .replace(ENTER, " ")
    .replace(FILLER, " ")
    .replace(/\b(courses?|lessons?|all|list|of)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

function openMatch(matches: Match[], wantsCourse: boolean, userId: string) {
  const [best] = matches;
  const course = { slug: best.courseSlug, title: best.courseTitle };
  return best.kind === "course" || wantsCourse
    ? openCourse(course, userId)
    : openCourse(course, userId, { id: best.id, title: best.title });
}

export function openProduct({ slug, name, courses }: Product): NoviEvent[] {
  const empty = courses.length ? "" : " It doesn't have any courses yet.";
  return [
    { type: "text", text: `Opening ${name}.${empty}` },
    { type: "open", href: `/products/${slug}` },
  ];
}

/** Opens the first topic they haven't completed, or the one after the topic on the screen. */
async function openNext(scope: Scope, userId: string, following = false): Promise<NoviEvent[]> {
  const progress = await progressIn(scope, userId);
  const topic = (following && progress.following) || progress.next;
  if (!topic) {
    return [
      {
        type: "text",
        text: `You've completed all of ${scope.product.name}. Well done! You can open any topic again from the list.`,
      },
    ];
  }
  if (topic.id === scope.lesson?.id) {
    return [{ type: "text", text: `You're already on "${topic.title}". Press play to start it.` }];
  }
  return [
    { type: "text", text: `Opening ${topic.title}.`.replace("?.", ".") },
    { type: "open", href: `/products/${scope.product.slug}/${topic.id}` },
  ];
}

export function openPage(
  page: "products" | "courses" | "my_learning",
  scope: Scope | null,
): NoviEvent[] {
  if (scope && page === "products") {
    return [
      { type: "text", text: "Opening the library." },
      { type: "open", href: "/welcome" },
    ];
  }
  if (scope && page === "courses") {
    return [
      {
        type: "text",
        text: `All the topics in ${scope.product.name} are in the list next to the video. Which one shall I open?`,
      },
    ];
  }
  // Without a scope, NOVI is in the library, so people are already there.
  if (page === "products") {
    return [
      {
        type: "text",
        text: "The compliance trainings and the products are right here on this page. Which one would you like?",
      },
    ];
  }
  return page === "courses"
    ? [
        { type: "text", text: "Opening the courses." },
        { type: "open", href: "/courses" },
      ]
    : [
        { type: "text", text: "Opening your learning." },
        { type: "open", href: "/dashboard" },
      ];
}

/** Opens the lesson, or the next one they haven't completed. */
export async function openCourse(
  course: { slug: string; title: string },
  userId: string,
  lesson?: { id: string; title: string },
): Promise<NoviEvent[]> {
  const href = await findCoursePage(course.slug, userId, lesson?.id);
  if (!href) return [{ type: "text", text: "Sorry, I can't find that course any more." }];
  return [
    { type: "text", text: `Opening ${lesson?.title ?? course.title}.`.replace("?.", ".") },
    { type: "open", href },
  ];
}
