"use client";

import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  return (
    <button
      type="button"
      className="cursor-pointer rounded-full px-3 py-1.5 transition-colors hover:bg-white/10 sm:px-4"
      onClick={async () => {
        await authClient.signOut();
        // A full page load, so nothing from this account stays in the browser's memory.
        window.location.replace("/sign-in");
      }}
    >
      Sign out
    </button>
  );
}
