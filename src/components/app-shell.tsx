import Link from "next/link";
import { Suspense } from "react";
import { getUser } from "@/lib/session";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

/** Header and page width for everything except the sign-in and sign-up pages. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-night text-white [&_:focus-visible]:outline-glow">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-4 py-1.5 sm:px-8 xl:px-10">
          <Logo onDark />
          <Suspense>
            <AccountNav />
          </Suspense>
        </div>
      </header>
      <main className="w-full flex-1 px-4 py-6 has-data-full-page:flex has-data-full-page:p-0 sm:px-8 sm:py-8 xl:px-10">
        {children}
      </main>
    </div>
  );
}

async function AccountNav() {
  const user = await getUser();
  return (
    <nav className="-ml-3 flex items-center gap-1 font-semibold sm:ml-0 sm:gap-2">
      {user ? (
        <>
          <NavLinks />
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
