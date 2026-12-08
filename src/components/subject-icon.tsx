import { ICON_LIBRARY } from "@/lib/icon-library";
import { DRAWINGS, LineIcon } from "./topic-icons";

/** The icon of each subject in the library, by its slug. */
const ICONS: Record<string, keyof typeof DRAWINGS> = {
  // Compliance
  hipaa: "lock",
  "fraud-waste-and-abuse": "coin",
  "information-security": "shield",
  posh: "hand",
  "general-compliance": "pageCheck",
  "code-of-conduct": "compass",
  "data-privacy": "key",
  "anti-bribery": "gift",
  "reporting-concerns": "megaphone",
  "responsible-use-of-ai": "robot",
  "business-continuity": "renew",
  "workplace-safety": "firstAid",

  // Products
  "delegation-oversight": "handOver",
  "policy-and-procedures": "contract",
  "regulatory-library": "shelf",
  "universe-management-system": "database",
  "internal-audit": "clipboardCheck",
  "external-audit": "searchCheck",
  "conflict-of-interest": "scale",
  "disaster-declaration": "bolt",
  "risk-management": "gauge",
  "kpi-monitoring": "chart",
  "calendar-central": "calendar",
  "designer-studio": "blocks",
  pqi: "pulse",
  "appeals-and-grievances": "reply",
};

type Props = {
  slug: string;
  /** Chosen on the admin page. */
  icon?: string | null;
  className: string;
};

/** Older tiles name a line drawing, such as "handOver". Its picture in the library is "hand-over". */
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const BY_ID = new Map(ICON_LIBRARY.map((entry) => [entry.id, entry]));
/** Line drawings that tiles could have before the icon library, and the picture closest to each. */
const ALIASES: Record<string, string> = {
  badge: "medal",
  box: "package",
  building: "office",
  card: "id-card",
  checklist: "clipboard-check",
  clipboard: "clipboard-check",
  done: "page-check",
  info: "light-bulb",
  network: "globe",
  "page-in": "inbox",
  "page-question": "thought",
  "person-plus": "people",
  screen: "desktop",
  search: "search-check",
  send: "envelope",
  split: "link",
  store: "cart",
  warning: "gauge",
  wrench: "tools",
};
const find = (name: string) => BY_ID.get(name) ?? BY_ID.get(ALIASES[kebab(name)] ?? kebab(name));

/** The picture of a subject in the icon library: the one chosen on the admin page, or its usual one. */
export function libraryIcon(slug: string, icon?: string | null) {
  return (icon && find(icon)) || find(ICONS[slug] ?? "book") || BY_ID.get("book")!;
}

/** The line drawing of a subject, for small places. */
export function subjectDrawing(slug: string, icon?: string | null): keyof typeof DRAWINGS {
  const drawing = libraryIcon(slug, icon).drawing;
  return drawing in DRAWINGS ? (drawing as keyof typeof DRAWINGS) : "book";
}

/** Colors picked by hand for the first subjects, which their books keep. Others have the color of their picture. */
const TINTS: Record<string, string> = {
  lock: "#0f9fae",
  coin: "#d99a0b",
  shield: "#2e9e5b",
  hand: "#e0527f",
  "page-check": "#2f74e0",
  compass: "#ef7d22",
  key: "#c08a12",
  gift: "#d63d5c",
  megaphone: "#f0613a",
  robot: "#7b5cf5",
  renew: "#1d9e8f",
  "first-aid": "#e03535",
  "hand-over": "#2f6fe0",
  contract: "#6a55d4",
  shelf: "#a35d22",
  database: "#0c9a9a",
  "clipboard-check": "#2f9d55",
  "search-check": "#2088d0",
  scale: "#b07d0c",
  bolt: "#e9a400",
  gauge: "#e5560b",
  chart: "#169443",
  calendar: "#dc3f3f",
  blocks: "#8652f2",
  pulse: "#e63a4f",
  reply: "#0a86ad",
};

/** A realistic 3D picture of the subject, in public/icons/books (Microsoft's Fluent Emoji, MIT). */
export function subjectPicture(slug: string, icon?: string | null) {
  return `/icons/books/${libraryIcon(slug, icon).id}.webp`;
}

/** The color of a subject's icon. */
export function subjectTint(slug: string, icon?: string | null) {
  const { id, tint } = libraryIcon(slug, icon);
  return TINTS[id] ?? tint;
}

/** A subject's icon, in the color of the text around it. */
export function SubjectIcon({ slug, icon, className }: Props) {
  return <LineIcon name={subjectDrawing(slug, icon)} className={className} />;
}
