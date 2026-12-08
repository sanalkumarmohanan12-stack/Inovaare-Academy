"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth-client";

/**
 * Someone opened a prospect's tour link while signed in as someone else, such as the admin trying their own
 * invitation. They choose: sign out and start the tour, or go back to their own Learning Studio.
 */
export function SwitchAccount({
  signedInAs,
  invitedName,
  link,
}: {
  signedInAs: string;
  invitedName: string;
  link: string;
}) {
  return (
    <div className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-5">
      <p>
        This tour link is for <strong>{invitedName}</strong>, but this browser is signed in as{" "}
        <strong>{signedInAs}</strong>.
      </p>
      <button
        type="button"
        className="btn w-full"
        onClick={async () => {
          await authClient.signOut();
          // A full page load, so nothing from the other account stays in the browser's memory.
          window.location.replace(link);
        }}
      >
        Sign out and start the tour
      </button>
      <Link href="/welcome" className="btn-quiet w-full">
        Stay signed in and go to my Library
      </Link>
    </div>
  );
}
