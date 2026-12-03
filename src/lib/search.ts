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
  enrolled: boolean;
};

/** Only the words about the topic. */
export const topicOf = (text: string) =>
  text
    .replace(/’/g, "'")
    .replace(/\ba (pill|peel)s?\b/gi, "appeal") // Speech recognition often mishears it.
    .replace(ASKING, " ");

export type Passage = {
  narration: string;
  lessonId: string;
  lessonTitle: string;
  courseSlug: string;
  courseTitle: string;
  enrolled: boolean;
};

/** The part of a lesson that best answers a question. It has to contain every word of the topic. */
export async function findPassage(question: string, userId: string): Promise<Passage | null> {
  const topic = topicOf(question);
  const [passage] = await db.$queryRaw<Passage[]>`
    WITH section AS (
      SELECT s.*, setweight(to_tsvector('english', s.title), 'A') ||
                  to_tsvector('english', s.narration) AS words
      FROM lesson_section s
    )
    SELECT s.narration, l.id AS "lessonId", l.title AS "lessonTitle",
           c.slug AS "courseSlug", c.title AS "courseTitle",
           EXISTS (SELECT 1 FROM enrollment e
                   WHERE e."courseId" = c.id AND e."userId" = ${userId}) AS enrolled
    FROM section s
    JOIN lesson l ON l.id = s."lessonId"
    JOIN module m ON m.id = l."moduleId"
    JOIN course c ON c.id = m."courseId"
    WHERE c.published AND s.words @@ plainto_tsquery('english', ${topic})
    ORDER BY ts_rank(s.words, plainto_tsquery('english', ${topic})) DESC, s."order", s.id
    LIMIT 1`;
  return passage ?? null;
}

/**
 * Published courses and lessons about a topic, best first. Any word can match, in any form
 * ("appeals" finds "appeal"), and titles count most. Returns null if the text names no topic.
 */
export async function searchLearning(
  text: string,
  userId: string,
  limit = 4,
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
                FROM lesson_section s WHERE s."lessonId" = l.id), ''))
      FROM lesson l JOIN module m ON m.id = l."moduleId"
    )
    SELECT item.kind, item.id, item.title, c.title AS "courseTitle", c.slug AS "courseSlug",
           EXISTS (SELECT 1 FROM enrollment e
                   WHERE e."courseId" = c.id AND e."userId" = ${userId}) AS enrolled
    FROM item JOIN course c ON c.id = item.course_id
    WHERE c.published AND item.words @@ ${query}::tsquery
    ORDER BY lower(item.title) = lower(${text}) DESC,
             ts_rank(item.words, ${query}::tsquery) DESC, item.title
    LIMIT ${limit}`;
}
