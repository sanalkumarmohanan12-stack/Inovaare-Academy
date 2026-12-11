// The twins are called with "Hey Ally" or "Hey Apex". Speech recognition has never heard of them: it
// writes "Hey Allie", "Hey alley", "Hailey", "a pecks", "apec" and so on.

/** Ally, as speech recognition writes it. */
const ALLY = "(?:al+(?:y|ie|i|ey|ee|ay)|aly)";
/** Apex, as speech recognition writes it. */
const APEX = "(?:a[ -]?pe(?:x|cks|ks|cs|c|ck)|apax|apics?|aipex|apecks)";
/**
 * More ways speech recognition writes the names, which only count right after "hey", "hi" or "okay":
 * on their own they are ordinary words ("Holly", "epic"). "Hey Ally" comes out as "Hey Holly",
 * "Hey Ellie" or "Hey Olly"; "Hey Apex" as "Hey a packs", "Hey a peaks", "Hey epics" or "Hey appex".
 */
const ALLY_HEARD = `(?:${ALLY}|h?ol+(?:y|ie)|el+(?:y|ie))`;
/**
 * Looser still, so only after a clear "hey", "hi", "hello" or "okay" (not "a" or "he", or "a valley"
 * would count): "Hey Ali", "Hey Eli", "Hey Ella", "Hey Kelly", "Hey Sally", "Hey Molly", "Hey Valley",
 * and said quickly, "Hey Al" or "Hey all" with nothing after it.
 */
const ALLY_LOOSE = `(?:h?[aeo]l+(?:y|ie|i|ey|ee|a|ah)|[kmpsvw][aeo]l+(?:y|ey|ie|i)|al|all(?=\\s*(?:[,.!?]|$)))`;
const APEX_HEARD = `(?:${APEX}|a[ -]?(?:packs?|peaks?|pecs)|epi(?:cs?|x)|apix|ap+ex|apeks)`;
/** Either twin, or both. */
const TWIN = `(?:${ALLY_HEARD}|${APEX_HEARD}|twins|the twins)`;
/** "Hey", and how it is written when said quickly: "he Ally", "a Ally", "eh Ally". */
const HEY = "(?:hey|hay|hei|he|hi|hai|hello|helo|eh|a|ay)";

const CALL = new RegExp(
  `\\b(?:${HEY}[\\s,.!]+${TWIN}|(?:hey|hay|hei|hi|hai|hello|helo|ok|okay)[\\s,.!]+${ALLY_LOOSE}|(?:ok|okay)[\\s,.!]+(?:${ALLY_HEARD}|${APEX_HEARD})|ha[iy]?l(?:e|i)?y|he+a?ly)\\b`,
  "gi",
);
const ALONE = new RegExp(`^\\W*(?:${ALLY}|${APEX})\\W*$`, "i");
/** The name first, without "hey": "Ally, what is a member?" or "Apex open the next topic". */
const FIRST = new RegExp(`^\\W*(?:${ALLY}|${APEX})\\b[\\s,.!?]*`, "i");

/** If someone called the twins, returns what they said after the name (often nothing). Otherwise null. */
export function afterName(text: string) {
  if (ALONE.test(text)) return "";
  const call = [...text.matchAll(CALL)].at(-1);
  if (!call) {
    const first = text.match(FIRST);
    return first ? text.slice(first[0].length).trim() : null;
  }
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
    .replace(CALL, (call) => (new RegExp(APEX_HEARD, "i").test(call) ? "Hey Apex" : "Hey Ally"))
    .replace(
      CLOSE_TO_NAME,
      (_, before: string, gap: string, name: string) => before + gap + named(name),
    )
    .replace(/\b(in+ov+a+re?|in+ovair)\b/gi, "Inovaare");
}
