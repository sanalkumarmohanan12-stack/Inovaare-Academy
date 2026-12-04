import { AuthTabs } from "./auth-tabs";
import { BrandPanel } from "./brand-panel";
import { Card3d } from "./card-3d";
import styles from "./glass.module.css";
import { Logo3d } from "./logo-3d";

/** A pane of glass that melts from white to blue: left to right on wide screens, downwards on phones. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate grid min-h-dvh lg:grid-cols-2">
      <div aria-hidden="true" className={styles.pane}>
        <span className={styles.disc} />
        <span className={styles.disc} />
      </div>
      <BrandPanel />
      <Card3d>
        <Logo3d className="mx-auto w-30" />
        <AuthTabs />
        {children}
      </Card3d>
    </div>
  );
}
