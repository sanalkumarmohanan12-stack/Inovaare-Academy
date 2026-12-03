import { Logo } from "@/components/logo";
import { AuthTabs } from "./auth-tabs";
import { BrandPanel } from "./brand-panel";
import { Card3d } from "./card-3d";

/** Half blue, half white: side by side on wide screens, top and bottom on phones. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh bg-surface lg:grid-cols-2">
      <BrandPanel />
      <Card3d>
        <Logo />
        <AuthTabs />
        {children}
      </Card3d>
    </div>
  );
}
