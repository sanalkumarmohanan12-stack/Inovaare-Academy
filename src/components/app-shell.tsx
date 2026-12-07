import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { STUDIO } from "@/lib/brand";
import { firstName } from "@/lib/first-name";
import { APP } from "@/lib/page-transitions";
import { getUser } from "@/lib/session";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";
import styles from "./app-shell.module.css";

/** Header for everything except the sign-in and sign-up pages. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition {...APP}>
      <div className={`${styles.page} flex min-h-dvh flex-col`}>
        <header className={styles.bar}>
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-4 py-1.5 sm:px-8 xl:px-10">
            <Logo />
            <Suspense fallback={<p className={greeting}>&nbsp;</p>}>
              <Greeting />
            </Suspense>
            <Suspense>
              <AccountNav />
            </Suspense>
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </ViewTransition>
  );
}

/** Between the logo and the links, or on a line of its own below them when there is no room. */
const greeting =
  "order-last w-full truncate pb-1 text-sm lg:order-none lg:w-auto lg:min-w-0 lg:flex-1 lg:pb-0 lg:text-center lg:text-base xl:text-lg";

async function Greeting() {
  const user = await getUser();
  if (!user) return null;
  return (
    <p className={greeting}>
      Welcome, <strong className="font-bold text-brand">{firstName(user.name)}</strong>, to {STUDIO}
    </p>
  );
}

async function AccountNav() {
  const user = await getUser();
  return (
    <nav className={`${styles.links} -ml-3 flex items-center gap-1 font-semibold sm:ml-0 sm:gap-2`}>
      {user ? (
        <>
          <NavLinks isAdmin={user.role === "ADMIN"} />
          <SignOutButton />
        </>
      ) : (
        <Link href="/sign-in" className="btn">
          Sign in
        </Link>
      )}
    </nav>
  );
}
