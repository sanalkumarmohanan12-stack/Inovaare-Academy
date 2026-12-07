import { PRODUCT_NAME } from "@/lib/brand";
import { WallLogo } from "./wall-logo";

/** The light side of the sign-in page: the name in glass letters, and the tagline. Phones have no room for them. */
export function BrandPanel() {
  return (
    <aside aria-label={PRODUCT_NAME} className="sticky top-0 hidden h-dvh items-center lg:flex">
      <WallLogo />
    </aside>
  );
}
