import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getInvite } from "@/lib/accounts";
import { PRODUCT_NAME } from "@/lib/brand";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join" };

/** The page of an invitation link, for someone at a customer company. */
export default function JoinPage({ params }: PageProps<"/join/[token]">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: Pick<PageProps<"/join/[token]">, "params">) {
  const { token } = await params;
  const invite = await getInvite(token);
  if (!invite) {
    return (
      <>
        <h1 className="mt-7 text-2xl font-semibold">This link doesn&apos;t work any more</h1>
        <p className="mt-2 text-muted">
          The invitation has been used already, or it has expired. Ask your contact at Inovaare for
          a new one. If you already made your account, sign in.
        </p>
        <Link href="/sign-in" className="btn mt-6 w-full">
          Sign in
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mt-7 text-2xl font-semibold">Welcome, {invite.name}</h1>
      <p className="mt-2 text-muted">
        {invite.company.name} has invited you to {PRODUCT_NAME}, Inovaare&apos;s training app. Make
        your account for <strong className="text-ink">{invite.email}</strong>.
      </p>
      <JoinForm token={token} />
    </>
  );
}
