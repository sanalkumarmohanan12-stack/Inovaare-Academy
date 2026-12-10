// Formatted text for short fields, such as a step's title and the words beside the instructor: a small, safe part of
// HTML. Bold, italic, underline and strikethrough, line breaks, and spans with a colour, a background, a size or one of
// a few fonts. Plain text is formatted text too. Everything else is dropped by `cleanRich`, which rebuilds the text from
// scratch, so that what is shown can never run a script. It works without a browser, on the server and in the page.

/** The fonts an author can choose. Each is found again from its name in a style. */
export const FONTS = {
  serif: 'Georgia, "Times New Roman", serif',
  mono: "ui-monospace, Menlo, Consolas, monospace",
  hand: '"Comic Sans MS", "Chalkboard SE", cursive',
} as const;

/** The sizes an author can choose, as the browser writes them. */
const SIZES = new Set(["small", "large", "x-large", "xx-large"]);
/** Each size, next to the text around it, so that "large" is larger also in a big title. */
const EM: Record<string, string> = {
  small: "0.85em",
  large: "1.2em",
  "x-large": "1.45em",
  "xx-large": "1.75em",
};
const NAME_OF_EM = Object.fromEntries(Object.entries(EM).map(([name, em]) => [em, name]));
/** `<font size>` and other sizes, to the nearest of SIZES. */
const SIZE_OF: Record<string, string> = {
  "1": "small",
  "2": "small",
  "x-small": "small",
  "xx-small": "small",
  "4": "large",
  "5": "x-large",
  "6": "xx-large",
  "7": "xx-large",
  "xxx-large": "xx-large",
};

const COLOUR =
  /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\))$/i;

const fontOf = (family: string) => {
  const f = family.toLowerCase();
  if (/mono|courier|consolas|menlo/.test(f)) return FONTS.mono;
  if (/comic|cursive|chalk|hand/.test(f)) return FONTS.hand;
  if (/serif/.test(f) && !/sans/.test(f)) return FONTS.serif;
  return null;
};

/** The allowed parts of a style, in a fixed order. */
function styleOf(style: string, extra: Record<string, string> = {}) {
  const found: Record<string, string> = {};
  for (const part of style.split(";")) {
    const at = part.indexOf(":");
    if (at === -1) continue;
    const name = part.slice(0, at).trim().toLowerCase();
    const value = part
      .slice(at + 1)
      .trim()
      .replace(/\s*!important$/i, "");
    found[name] = value;
  }
  Object.assign(found, extra);
  const out: string[] = [];
  const colour = (name: string) => {
    const value = found[name];
    if (value && COLOUR.test(value)) out.push(`${name}: ${value.toLowerCase()}`);
  };
  colour("color");
  colour("background-color");
  if (/^(bold|bolder|[6-9]00)$/i.test(found["font-weight"] ?? "")) out.push("font-weight: bold");
  if (/^italic$/i.test(found["font-style"] ?? "")) out.push("font-style: italic");
  const lines = `${found["text-decoration"] ?? ""} ${found["text-decoration-line"] ?? ""}`;
  const decoration = ["underline", "line-through"].filter((d) => lines.includes(d));
  if (decoration.length) out.push(`text-decoration: ${decoration.join(" ")}`);
  const size = found["font-size"]?.toLowerCase() ?? "";
  const named = SIZES.has(size) ? size : (SIZE_OF[size] ?? NAME_OF_EM[size]);
  if (named) out.push(`font-size: ${EM[named]}`);
  const font = found["font-family"] && fontOf(found["font-family"]);
  if (font) out.push(`font-family: ${font}`);
  return out.join("; ");
}

const attributeOf = (attributes: string, name: string) => {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(
    attributes,
  );
  return match ? decode(match[2] ?? match[3] ?? match[4] ?? "") : null;
};

function decode(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    const lower = code.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16) || 32);
    if (lower.startsWith("#")) return String.fromCodePoint(Number(lower.slice(1)) || 32);
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[lower] ?? whole;
  });
}

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SIMPLE: Record<string, string> = {
  b: "b",
  strong: "b",
  i: "i",
  em: "i",
  u: "u",
  s: "s",
  strike: "s",
  del: "s",
};

/** Formatted text with only what is allowed, and every tag closed. */
export function cleanRich(html: string): string {
  if (!/[<&>"\n]/.test(html)) return html;
  let out = "";
  /** The open tags: what closes them, or "" for one that writes nothing. */
  const open: { name: string; close: string }[] = [];
  const token = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|<!--[\s\S]*?-->|([^<]+|<)/gi;
  for (const [, closing, rawName, attributes, text] of html.matchAll(token)) {
    if (text !== undefined) {
      // A line break typed in the field is a <br>.
      out += escape(decode(text)).replace(/\r?\n/g, "<br>");
      continue;
    }
    if (!rawName) continue; // A comment.
    const name = rawName.toLowerCase();
    const block = name === "div" || name === "p";
    if (closing) {
      const at = open.findLastIndex((t) => t.name === (SIMPLE[name] ?? name));
      if (at === -1) continue;
      for (const t of open.splice(at).reverse()) out += t.close;
      continue;
    }
    if (name === "br") {
      out += "<br>";
    } else if (block) {
      // A new block is a new line.
      if (out && !out.endsWith("<br>")) out += "<br>";
      if (!/\/\s*$/.test(attributes)) open.push({ name, close: "" });
    } else if (SIMPLE[name]) {
      out += `<${SIMPLE[name]}>`;
      open.push({ name: SIMPLE[name], close: `</${SIMPLE[name]}>` });
    } else if (name === "span" || name === "font") {
      const extra: Record<string, string> = {};
      if (name === "font") {
        const color = attributeOf(attributes, "color");
        const face = attributeOf(attributes, "face");
        const size = attributeOf(attributes, "size");
        if (color) extra.color = color;
        if (face) extra["font-family"] = face;
        if (size) extra["font-size"] = size;
      }
      const style = styleOf(attributeOf(attributes, "style") ?? "", extra);
      if (style) out += `<span style="${escape(style)}">`;
      open.push({ name, close: style ? "</span>" : "" });
    }
    // Any other tag is left out, and the text in it kept.
  }
  for (const t of open.reverse()) out += t.close;
  let clean = out.replace(/^(<br>)+|(<br>)+$/g, "");
  // Formatting around nothing.
  for (let before = ""; before !== clean;) {
    before = clean;
    clean = clean.replace(/<(b|i|u|s)><\/\1>|<span style="[^"]*"><\/span>/g, "");
  }
  return clean;
}

/** The words of formatted text, without the formatting. Plain text comes back as it is. */
export function plainOf(html: string): string {
  if (!/[<&\n]/.test(html)) return html;
  return decode(
    cleanRich(html)
      .replace(/<br>/g, " ")
      .replace(/<[^>]+>/g, ""),
  ).replace(/ /g, " ");
}

/** A rule for a formatted field: at most `max` characters of words, and room for the formatting. */
export const fitsRich = (max: number) => (html: string) =>
  html.length <= max * 20 && plainOf(html).length <= max;
