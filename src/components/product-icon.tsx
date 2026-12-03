import Image from "next/image";

/** Products with a picture in public/product-icons, named after their slug. Others get a folder. */
const PICTURES = new Set([
  "delegation-oversight",
  "policy-and-procedures",
  "regulatory-library",
  "universe-management-system",
  "internal-audit",
  "external-audit",
  "conflict-of-interest",
  "disaster-declaration",
  "risk-management",
  "kpi-monitoring",
  "calendar-central",
  "designer-studio",
  "pqi",
  "appeals-and-grievances",
]);

export function ProductIcon({ slug, className }: { slug: string; className?: string }) {
  return (
    <Image
      src={`/product-icons/${PICTURES.has(slug) ? slug : "other"}.png`}
      alt=""
      width={256}
      height={256}
      loading="eager"
      draggable={false}
      className={className}
    />
  );
}
