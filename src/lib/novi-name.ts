// Speech recognition has never heard of NOVI. It writes "Movie", "Navy", "Nobi", "no we" and so on.

/** One word that sounds like NOVI. */
const WORD = "(?:kn|n|m)(?:o+h?|a+|au|ou|u)[bvw]+h?(?:i+[ea]?|y|ee|ey|a)";
/** The name split into two words. Only trusted straight after "hey". */
const SPLIT = "(?:no|know|now|new)[ -](?:vee|v|we|be|bee|me|way|vi)";
const HEY = "(?:hey|hay|hei|hi|hai|hello|helo)";

const CALL = new RegExp(
  `\\b(?:${HEY}[\\s,.!]+(?:${WORD}|${SPLIT})|(?:ok|okay|he|yay|play)[\\s,.!]+${WORD}|h[ae]y?no(?:v|b)i|hanoi)\\b`,
  "gi",
);
const ALONE = new RegExp(`^\\W*(?:${WORD})\\W*$`, "i");

/** If someone called NOVI, returns what they said after the name (often nothing). Otherwise null. */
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
  `\\b(${HEY}|thanks|thank you|bye|bye bye|goodbye|good morning|good afternoon|good evening|good night)([\\s,]+)${WORD}\\b`,
  "gi",
);

/** Corrects the names people say to NOVI. */
export function fixNames(text: string) {
  return text
    .replace(CALL, "Hey NOVI")
    .replace(CLOSE_TO_NAME, "$1$2NOVI")
    .replace(/\b(novi|novy|novie|novee|nobi)\b/gi, "NOVI")
    .replace(/\b(in+ov+a+re?|in+ovair)\b/gi, "Inovaare");
}
