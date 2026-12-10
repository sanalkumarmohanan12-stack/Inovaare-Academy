import { cleanRich } from "@/lib/rich-text";

/** Formatted text, such as a step's title, with only the formatting that is allowed. */
export function Rich({ html, className }: { html: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: cleanRich(html) }} />;
}
