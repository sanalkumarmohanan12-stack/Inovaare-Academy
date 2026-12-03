"use client";

import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  return (
    <button
      type="button"
      className="cursor-pointer text-muted hover:text-brand"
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
