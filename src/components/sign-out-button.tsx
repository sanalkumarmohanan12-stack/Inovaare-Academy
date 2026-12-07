"use client";

import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  return (
    <button
      type="button"
      className="ml-1 cursor-pointer rounded-full bg-danger px-3 py-1.5 text-white shadow-[0_2px_8px_rgb(180_35_35/0.3)] transition-colors hover:bg-[#8f1b1b] sm:px-4"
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
