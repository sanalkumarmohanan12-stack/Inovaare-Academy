// The twins are called with "Hey Ally" or "Hey Apex". Speech recognition has never heard of them: it
// writes "Hey Allie", "Hey alley", "Hailey", "a pecks", "apec" and so on.

/** Ally, as speech recognition writes it. */
const ALLY = "(?:al+(?:y|ie|i|ey|ee|ay)|aly)";
/** Apex, as speech recognition writes it. */
const APEX = "(?:a[ -]?pe(?:x|cks|ks|cs|c|ck)|apax|apics?|aipex|apecks)";
/** Either twin, or both. */
const TWIN = `(?:${ALLY}|${APEX}|twins|the twins)`;
const HEY = "(?:hey|hay|hei|hi|hai|hello|helo)";

const CALL = new RegExp(
  `\\b(?:${HEY}[\\s,.!]+${TWIN}|(?:ok|okay)[\\s,.!]+(?:${ALLY}|${APEX})|ha[iy]?l(?:e|i)?y)\\b`,
  "gi",
);
const ALONE = new RegExp(`^\\W*(?:${ALLY}|${APEX})\\W*$`, "i");

/** If someone called the twins, returns what they said after the name (often nothing). Otherwise null. */
export function afterName(text: string) {
  if (ALONE.test(text)) return "";
  const call = [...text.matchAll(CALL)].at(-1);
  if (!call) return null;
  return text
    .slice(call.index + call[0].length)
    .replace(/^[\s,.!?]+/, "")
    .trim();
}

const CLOSE_TO_NAME = new RegExp(
  `\\b(${HEY}|thanks|thank you|bye|bye bye|goodbye|good morning|good afternoon|good evening|good night)([\\s,]+)(${ALLY}|${APEX})\\b`,
  "gi",
);
const named = (word: string) => (new RegExp(`^${APEX}$`, "i").test(word) ? "Apex" : "Ally");

/** Corrects the names people say to the twins. */
export function fixNames(text: string) {
  return text
    .replace(CALL, (call) => (new RegExp(APEX, "i").test(call) ? "Hey Apex" : "Hey Ally"))
    .replace(
      CLOSE_TO_NAME,
      (_, before: string, gap: string, name: string) => before + gap + named(name),
    )
    .replace(/\b(in+ov+a+re?|in+ovair)\b/gi, "Inovaare");
}
