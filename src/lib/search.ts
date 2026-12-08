import "server-only";
import { db } from "./db";

/** Words people use to ask for something, which say nothing about the topic. */
const ASKING =
  /\b(hi|hello|hey|novi|please|thanks?|i'?d|i'?m|like|want|wanna|need|learn(ing)?|teach|train(ing)?|study|show|tell|find|give|help|know|understand|explain|courses?|lessons?|topics?|something|anything|everything|available|start|get|open|enter|join|enroll?|take|can|mean|means|meaning|define|definition|more|today|tonight|tomorrow|now|maybe|just|really|suggest|recommend)\b/gi;

export type Match = {
  kind: "course" | "lesson";
  id: string;
  title: string;
  courseTitle: string;
  courseSlug: string;
};

/** Only the words about the topic. */
export const topicOf = (text: string) =>
  text
    .replace(/’/g, "'")
    .replace(/\ba (pill|peel)s?\b/gi, "appeal") // Speech recognition often mishears it.
    .replace(ASKING, " ");

/** Questions about what something is, rather than how to do a task. */
const BACKGROUND =
  /\b(what(?:'?s| is| are| does| do)?|who|why|means?|meaning|define|definition|explain|stands? for|how do(?:es)? .+ work)\b/i;

/** The X in "What is an X?" and "What does X mean?" */
const TERM =
  /\bwhat(?:'?s| is| are| does| do)\s+(?:an?\s+|the\s+)?([a-z][a-z -]*?)s?(?:\s+(?:means?|stands? for))?\s*[?.!]*$/i;

const PLURAL = String.raw`\m([b-df-hj-np-tv-xz]{2,})s\M`;

export type Passage = {
  narration: string;
  lessonId: string;
  lessonTitle: string;
  courseSlug: string;
  courseTitle: string;
};

/**
 * The part of a lesson that best answers a question. It has to contain every word of the topic.
 * Introductions explain what things are, so those questions look there first.
 */
export async function findPassage(
  question: string,
  productId: string | null = null,
): Promise<Passage | null> {
  // PostgreSQL doesn't see that "FDRs" is the plural of "FDR", because the word has no vowel.
  const topic = topicOf(question).replace(/\b([b-df-hj-np-tv-xz]{2,})s\b/gi, "$1");
  const background = BACKGROUND.test(question.replace(/’/g, "'"));
  const term = question.replace(/’/g, "'").trim().match(TERM)?.[1];
  const asked = question.toLowerCase().replace(/[^a-z0-9]/g, ""); // Some topics are a question.
  const says = term ? String.raw`\m${term}s?\M (is|are|means) (?!a term)` : null;
  const [passage] = await db.$queryRaw<Passage[]>`
    WITH section AS (
      SELECT s.*, regexp_replace(l.title, ${PLURAL}, '\\1', 'gi') AS lesson,
             setweight(to_tsvector('english', regexp_replace(s.title, ${PLURAL}, '\\1', 'gi')), 'A') ||
             setweight(to_tsvector('english', regexp_replace(array_to_string(s.bullets, '. '), ${PLURAL}, '\\1', 'gi')), 'B') ||
             to_tsvector('english', regexp_replace(s.narration, ${PLURAL}, '\\1', 'gi')) AS words
      FROM lesson_section s JOIN lesson l ON l.id = s."lessonId"
    ), found AS (
      SELECT s.*, l.title AS "lessonTitle", c.slug AS "courseSlug", c.title AS "courseTitle",
             ${background}::boolean AND c.kind = 'INTRODUCTION' AS explains,
             to_tsvector('english', s.lesson) @@ q AS about,
             regexp_replace(lower(l.title), '[^a-z0-9]', '', 'g') = ${asked} AS named,
             EXISTS (SELECT 1 FROM unnest(s.bullets) b
                     WHERE plainto_tsquery('english', split_part(b, ' – ', 1)) = q)
               OR coalesce(s.narration ~* ${says}, false) AS defines,
             ts_rank(s.words, q) AS rank
      FROM section s
      JOIN lesson l ON l.id = s."lessonId"
      JOIN module m ON m.id = l."moduleId"
      JOIN course c ON c.id = m."courseId"
      CROSS JOIN plainto_tsquery('english', ${topic}) q
      WHERE c.published AND s.words @@ q
        AND NOT (SELECT p.disabled FROM product p WHERE p.id = c."productId")
        AND s.kind <> 'QUIZ' -- NOVI doesn't help with the questions.
        -- The title of a topic, which explains nothing. Some topics begin with a longer scene that does.
        AND NOT (s.layout = 'SCENE' AND s."order" = 1 AND length(s.narration) < 200)
        AND c."productId" = coalesce(${productId}, c."productId")
    )
    SELECT narration, "lessonId", "lessonTitle", "courseSlug", "courseTitle"
    FROM found
    ORDER BY explains DESC, named DESC, (explains AND defines) DESC, (explains AND about) DESC,
             CASE WHEN explains AND about THEN "order" END, -- Read that lesson from its beginning.
             rank DESC, "order", id
    LIMIT 1`;
  return passage ?? null;
}

/**
 * Published courses and lessons about a topic, best first. Any word can match, in any form
 * ("appeals" finds "appeal"), and titles count most. Returns null if the text names no topic.
 */
export async function searchLearning(
  text: string,
  limit = 4,
  productId: string | null = null,
): Promise<Match[] | null> {
  const topic = topicOf(text);
  const [{ query }] = await db.$queryRaw<{ query: string }[]>`
    SELECT replace(plainto_tsquery('english', ${topic})::text, ' & ', ' | ') AS query`;
  if (!query) return null;

  return db.$queryRaw<Match[]>`
    WITH item AS (
      SELECT 'course' AS kind, c.id, c.title, c.id AS course_id,
             setweight(to_tsvector('english', c.title), 'A') ||
             setweight(to_tsvector('english', c.summary), 'B') AS words
      FROM course c
      UNION ALL
      SELECT 'lesson', l.id, l.title, m."courseId",
             setweight(to_tsvector('english', l.title), 'A') ||
             setweight(to_tsvector('english', l.summary), 'B') ||
             to_tsvector('english', coalesce(
               (SELECT string_agg(s.title || ' ' || s.narration, ' ')
                FROM lesson_section s WHERE s."lessonId" = l.id AND s.kind <> 'QUIZ'), ''))
      FROM lesson l JOIN module m ON m.id = l."moduleId"
    )
    SELECT item.kind, item.id, item.title, c.title AS "courseTitle", c.slug AS "courseSlug"
    FROM item JOIN course c ON c.id = item.course_id
    WHERE c.published AND item.words @@ ${query}::tsquery
      AND NOT (SELECT p.disabled FROM product p WHERE p.id = c."productId")
      AND c."productId" = coalesce(${productId}, c."productId")
    ORDER BY lower(item.title) = lower(${text}) DESC,
             ts_rank(item.words, ${query}::tsquery) DESC, item.title
    LIMIT ${limit}`;
}
