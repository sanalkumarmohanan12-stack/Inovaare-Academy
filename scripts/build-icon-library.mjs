// Builds the icon library of the admin page: 3D pictures from Microsoft's Fluent Emoji (MIT), made small in
// public/icons/books/, and src/lib/icon-library.ts, which lists them with a color that suits each one.
//   node scripts/build-icon-library.mjs
// Pictures that are there already aren't downloaded again.

import { existsSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const SOURCE = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets";
const FOLDER = "public/icons/books";

// [id, name at Fluent Emoji, label, group, line drawing for small places]. The first ones were there already.
const ICONS = [
  ["lock", "Locked", "Padlock", "Security and privacy", "lock"],
  ["key", "Old key", "Old key", "Security and privacy", "key"],
  ["shield", "Shield", "Shield", "Security and privacy", "shield"],
  ["locked-key", "Locked with key", "Lock and key", "Security and privacy", "lock"],
  ["id-card", "Identification card", "ID card", "Security and privacy", "card"],
  ["eye", "Eye", "Eye", "Security and privacy", "search"],
  ["link", "Link", "Link", "Security and privacy", "network"],
  ["police-light", "Police car light", "Alarm light", "Security and privacy", "warning"],
  ["gauge", "Warning", "Warning sign", "Safety and risk", "gauge"],
  ["stop-sign", "Stop sign", "Stop sign", "Safety and risk", "warning"],
  ["first-aid", "Construction", "Safety barrier", "Safety and risk", "firstAid"],
  ["fire-extinguisher", "Fire extinguisher", "Fire extinguisher", "Safety and risk", "firstAid"],
  ["fire", "Fire", "Fire", "Safety and risk", "warning"],
  ["bolt", "Tornado", "Tornado", "Safety and risk", "bolt"],
  ["renew", "Counterclockwise arrows button", "Arrows going round", "Safety and risk", "renew"],
  ["hospital", "Hospital", "Hospital", "Health care", "hospital"],
  ["stethoscope", "Stethoscope", "Stethoscope", "Health care", "hospital"],
  ["pill", "Pill", "Pill", "Health care", "firstAid"],
  ["syringe", "Syringe", "Syringe", "Health care", "firstAid"],
  ["bandage", "Adhesive bandage", "Bandage", "Health care", "firstAid"],
  ["heart", "Anatomical heart", "Heart", "Health care", "pulse"],
  ["dna", "Dna", "DNA", "Health care", "pulse"],
  ["microscope", "Microscope", "Microscope", "Health care", "search"],
  ["test-tube", "Test tube", "Test tube", "Health care", "pulse"],
  ["microbe", "Microbe", "Microbe", "Health care", "pulse"],
  ["thermometer", "Thermometer", "Thermometer", "Health care", "gauge"],
  ["mask", "Face with medical mask", "Medical mask", "Health care", "firstAid"],
  ["ambulance", "Ambulance", "Ambulance", "Health care", "hospital"],
  ["pulse", "Chart increasing", "Rising chart", "Money and results", "pulse"],
  ["chart", "Bar chart", "Bar chart", "Money and results", "chart"],
  ["chart-down", "Chart decreasing", "Falling chart", "Money and results", "chart"],
  ["coin", "Money bag", "Money bag", "Money and results", "coin"],
  ["gift", "Money with wings", "Money with wings", "Money and results", "gift"],
  ["banknote", "Dollar banknote", "Banknote", "Money and results", "coin"],
  ["credit-card", "Credit card", "Credit card", "Money and results", "card"],
  ["receipt", "Receipt", "Receipt", "Money and results", "page"],
  ["abacus", "Abacus", "Abacus", "Money and results", "chart"],
  ["gem", "Gem stone", "Gem", "Money and results", "badge"],
  ["target", "Bullseye", "Target", "Money and results", "target"],
  ["trophy", "Trophy", "Trophy", "Money and results", "badge"],
  ["medal", "1st place medal", "Medal", "Money and results", "badge"],
  ["hundred", "Hundred points", "Hundred points", "Money and results", "done"],
  ["scale", "Balance scale", "Balance scale", "Law and organization", "scale"],
  [
    "classical-building",
    "Classical building",
    "Government building",
    "Law and organization",
    "bank",
  ],
  ["bank", "Bank", "Bank", "Law and organization", "bank"],
  ["office", "Office building", "Office building", "Law and organization", "building"],
  ["briefcase", "Briefcase", "Briefcase", "Law and organization", "box"],
  ["hand-over", "Handshake", "Handshake", "Law and organization", "handOver"],
  ["contract", "Scroll", "Scroll", "Law and organization", "contract"],
  ["hand", "Raised hand", "Raised hand", "Law and organization", "hand"],
  ["compass", "Compass", "Compass", "Law and organization", "compass"],
  ["house", "House", "House", "Law and organization", "house"],
  ["book", "Blue book", "Book", "Documents", "book"],
  ["shelf", "Books", "Books", "Documents", "shelf"],
  ["open-book", "Open book", "Open book", "Documents", "book"],
  ["ledger", "Ledger", "Ledger", "Documents", "book"],
  ["page", "Page facing up", "Page", "Documents", "page"],
  ["memo", "Memo", "Memo", "Documents", "page"],
  ["clipboard-check", "Clipboard", "Clipboard", "Documents", "clipboardCheck"],
  ["page-check", "Check mark button", "Check mark", "Documents", "pageCheck"],
  ["database", "File cabinet", "File cabinet", "Documents", "database"],
  ["card-box", "Card file box", "Card box", "Documents", "database"],
  ["dividers", "Card index dividers", "Index dividers", "Documents", "database"],
  ["bookmark", "Bookmark tabs", "Bookmark tabs", "Documents", "page"],
  ["label", "Label", "Label", "Documents", "badge"],
  ["pushpin", "Pushpin", "Pushpin", "Documents", "flag"],
  ["paperclip", "Paperclip", "Paperclip", "Documents", "page"],
  ["pencil", "Pencil", "Pencil", "Documents", "contract"],
  ["pen", "Fountain pen", "Fountain pen", "Documents", "contract"],
  ["calendar", "Calendar", "Calendar", "Time and planning", "calendar"],
  ["spiral-calendar", "Spiral calendar", "Spiral calendar", "Time and planning", "calendar"],
  ["hourglass", "Hourglass done", "Hourglass", "Time and planning", "gauge"],
  ["alarm-clock", "Alarm clock", "Alarm clock", "Time and planning", "gauge"],
  ["stopwatch", "Stopwatch", "Stopwatch", "Time and planning", "gauge"],
  ["flag", "Triangular flag", "Flag", "Time and planning", "flag"],
  ["finish", "Chequered flag", "Finish flag", "Time and planning", "flag"],
  ["rocket", "Rocket", "Rocket", "Time and planning", "send"],
  ["puzzle", "Puzzle piece", "Puzzle piece", "Time and planning", "blocks"],
  ["seedling", "Seedling", "Seedling", "Time and planning", "renew"],
  ["robot", "Robot", "Robot", "Technology", "robot"],
  ["laptop", "Laptop", "Laptop", "Technology", "screen"],
  ["desktop", "Desktop computer", "Computer", "Technology", "screen"],
  ["phone", "Mobile phone", "Mobile phone", "Technology", "screen"],
  ["gear", "Gear", "Gear", "Technology", "wrench"],
  ["tools", "Hammer and wrench", "Tools", "Technology", "wrench"],
  ["toolbox", "Toolbox", "Toolbox", "Technology", "wrench"],
  ["nut-bolt", "Nut and bolt", "Nut and bolt", "Technology", "wrench"],
  ["light-bulb", "Light bulb", "Light bulb", "Technology", "info"],
  ["plug", "Electric plug", "Plug", "Technology", "bolt"],
  ["antenna", "Satellite antenna", "Antenna", "Technology", "network"],
  ["globe", "Globe with meridians", "Globe", "Technology", "network"],
  ["magnet", "Magnet", "Magnet", "Technology", "target"],
  ["search-check", "Magnifying glass tilted left", "Magnifying glass", "Technology", "searchCheck"],
  ["blocks", "Artist palette", "Palette", "Technology", "blocks"],
  ["package", "Package", "Package", "Technology", "box"],
  ["cart", "Shopping cart", "Shopping cart", "Technology", "store"],
  ["truck", "Delivery truck", "Delivery truck", "Technology", "send"],
  ["megaphone", "Megaphone", "Megaphone", "People and talking", "megaphone"],
  ["reply", "Speech balloon", "Speech balloon", "People and talking", "reply"],
  ["thought", "Thought balloon", "Thought balloon", "People and talking", "reply"],
  ["bell", "Bell", "Bell", "People and talking", "info"],
  ["envelope", "Envelope", "Envelope", "People and talking", "send"],
  ["inbox", "Inbox tray", "Inbox", "People and talking", "inbox"],
  ["telephone", "Telephone receiver", "Telephone", "People and talking", "reply"],
  ["people", "Busts in silhouette", "People", "People and talking", "people"],
  ["person", "Bust in silhouette", "Person", "People and talking", "person"],
  ["speaking-head", "Speaking head", "Speaking head", "People and talking", "megaphone"],
  ["brain", "Brain", "Brain", "People and talking", "info"],
  ["thumbs-up", "Thumbs up", "Thumbs up", "People and talking", "done"],
  ["raising-hands", "Raising hands", "Raising hands", "People and talking", "hand"],
  ["graduation", "Graduation cap", "Graduation cap", "People and talking", "badge"],
  ["star", "Star", "Star", "People and talking", "badge"],
  ["sparkles", "Sparkles", "Sparkles", "People and talking", "badge"],
];

const snake = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_");

async function download(name) {
  const tries = [
    `${SOURCE}/${encodeURIComponent(name)}/3D/${snake(name)}_3d.png`,
    `${SOURCE}/${encodeURIComponent(name)}/Default/3D/${snake(name)}_3d_default.png`,
  ];
  for (const url of tries) {
    const response = await fetch(url);
    if (response.ok) return Buffer.from(await response.arrayBuffer());
  }
  return null;
}

/** The strong color of a picture, dark enough for white words beside it. */
async function tintOf(file) {
  const { data } = await sharp(file)
    .resize(48, 48)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let [r, g, b, n] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (max === 0 || (max - min) / max < 0.35) continue;
    const weight = (max - min) / 255;
    r += data[i] * weight;
    g += data[i + 1] * weight;
    b += data[i + 2] * weight;
    n += weight;
  }
  if (n < 20) return "#475569";
  [r, g, b] = [r / n, g / n, b / n];
  // Lighter colors are darkened, so that the color reads as a color on cream.
  const light = 0.299 * r + 0.587 * g + 0.114 * b;
  const f = light > 120 ? 120 / light : 1;
  const hex = (v) =>
    Math.round(Math.min(255, v * f))
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

const entries = [];
const missing = [];
for (const [id, name, label, group, drawing] of ICONS) {
  const file = `${FOLDER}/${id}.webp`;
  if (!existsSync(file)) {
    const png = await download(name);
    if (!png) {
      missing.push(name);
      continue;
    }
    await sharp(png)
      .resize(192, 192, { fit: "contain", background: "#0000" })
      .webp({ quality: 82 })
      .toFile(file);
  }
  entries.push({ id, label, group, drawing, tint: await tintOf(file) });
}

writeFileSync(
  "src/lib/icon-library.ts",
  `// Made by scripts/build-icon-library.mjs. The pictures are in public/icons/books/ (Microsoft's Fluent Emoji, MIT).

/** A picture for a book in the library, with the color that suits it and a line drawing for small places. */
export type LibraryIcon = { id: string; label: string; group: string; drawing: string; tint: string };

export const ICON_LIBRARY: LibraryIcon[] = ${JSON.stringify(entries, null, 2)};
`,
);
console.log(`${entries.length} icons.${missing.length ? ` Not found: ${missing.join(", ")}` : ""}`);
