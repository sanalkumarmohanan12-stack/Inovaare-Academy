import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getTourInvite } from "@/lib/accounts";
import { getUser } from "@/lib/session";
import { ExploreForm } from "./explore-form";
import { SwitchAccount } from "./switch-account";

export const metadata: Metadata = { title: "Explore the products" };

/** Where prospects begin: a short form, then a tour of Inovaare's products. */
export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <>
      <h1 className="mt-7 text-2xl font-semibold">Explore Inovaare&apos;s products</h1>
      <p className="mt-2 text-muted">
        Take a guided tour of each product: short videos and click-throughs of the real screens.
        Tell us who you are, and you&apos;re in.
      </p>
      <Suspense fallback={<div className="h-96" />}>
        <Form searchParams={searchParams} />
      </Suspense>
      <p className="mt-5 text-center text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-accent">
          Sign in
        </Link>
      </p>
    </>
  );
}

/**
 * Someone who is signed in already goes straight to their Learning Studio, unless they opened someone else's tour
 * link. A prospect who came with the personal link from an invitation email finds their details filled in.
 */
async function Form({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  const { invite: token } = await searchParams;
  const [user, invite] = await Promise.all([
    getUser(),
    getTourInvite(typeof token === "string" ? token : undefined),
  ]);
  if (user) {
    // Signed in as someone else, such as the admin trying an invitation: let them choose.
    if (invite && user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return (
        <SwitchAccount
          signedInAs={user.email}
          invitedName={invite.name}
          link={`/explore?invite=${encodeURIComponent(invite.id)}`}
        />
      );
    }
    redirect("/welcome");
  }
  return (
    <ExploreForm
      invite={
        invite && {
          token: invite.id,
          name: invite.name,
          email: invite.email,
          company: invite.companyName,
        }
      }
    />
  );
}
