import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { getUser } from "@/lib/session";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Inovaare Academy", template: "%s · Inovaare Academy" },
  description: "Live, instructor-led training with an AI instructor.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="text-lg font-bold">
              Inovaare <span className="text-brand">Academy</span>
            </Link>
            <Suspense>
              <AccountNav />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
          {children}
        </main>
      </body>
    </html>
  );
}

async function AccountNav() {
  const user = await getUser();
  return (
    <nav className="flex items-center gap-4 text-sm font-semibold sm:gap-6">
      {user ? (
        <>
          <Link href="/dashboard" className="hover:text-brand">
            My learning
          </Link>
          <SignOutButton />
        </>
      ) : (
        <>
          <Link href="/sign-in" className="hover:text-brand">
            Sign in
          </Link>
          <Link href="/sign-up" className="btn">
            Create account
          </Link>
        </>
      )}
    </nav>
  );
}
