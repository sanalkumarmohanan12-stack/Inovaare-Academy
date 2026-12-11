import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { afterSignIn } from "@/lib/after-sign-in";
import { PRODUCT } from "@/lib/brand";
import { companySso } from "@/lib/company-sso";
import { getUser } from "@/lib/session";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <>
      <h1 className="mt-7 text-2xl font-semibold">Sign in to {PRODUCT}</h1>
      <Suspense fallback={<div className="h-84" />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
      <p className="mt-5 border-t border-line pt-4 text-center text-muted">
        Looking at Inovaare&apos;s products?{" "}
        <Link href="/explore" className="font-semibold text-accent">
          Take the product tour
        </Link>
      </p>
    </>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  // Better Auth adds ?error=… when the company sign-in fails. A training's link adds ?next=, to go there after.
  const { error, next } = await searchParams;
  const to = afterSignIn(next);
  if (await getUser()) redirect(to);
  return (
    <SignInForm companyReady={companySso !== null} companyFailed={error !== undefined} to={to} />
  );
}
