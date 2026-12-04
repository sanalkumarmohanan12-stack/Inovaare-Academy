import { PRODUCT_NAME } from "@/lib/brand";
import { WallLogo } from "./wall-logo";

/**
 * The light side of the sign-in page: the logo on the wall, and the tagline below it. Phones
 * have no room for them.
 */
export function BrandPanel() {
  return (
    <aside aria-label={PRODUCT_NAME} className="sticky top-0 hidden h-dvh lg:block">
      <WallLogo />
    </aside>
  );
}
