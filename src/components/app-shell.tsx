import Link from "next/link";
import { Suspense } from "react";
import { getUser } from "@/lib/session";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

/** Header and page width for everything except the sign-in and sign-up pages. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
          <Logo />
          <Suspense>
            <AccountNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </div>
  );
}

async function AccountNav() {
  const user = await getUser();
  return (
    <nav className="flex items-center gap-4 font-semibold sm:gap-6">
      {user ? (
        <>
          <Link href="/dashboard" className="hover:text-brand">
            My learning
          </Link>
          <Link href="/courses" className="hover:text-brand">
            Courses
          </Link>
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
