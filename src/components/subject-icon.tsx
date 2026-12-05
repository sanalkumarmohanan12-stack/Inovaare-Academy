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

/** A subject's icon, in the color of the text around it. */
export function SubjectIcon({ slug, icon, className }: Props) {
  const chosen = icon && icon in DRAWINGS ? (icon as keyof typeof DRAWINGS) : null;
  return <LineIcon name={chosen ?? ICONS[slug] ?? "book"} className={className} />;
}
