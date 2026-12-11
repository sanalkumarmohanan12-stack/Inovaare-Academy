"use client";

import { authClient } from "@/lib/auth-client";

/**
 * Prospects "leave the tour" and go back to its start, with the words on the button. Everyone else
 * signs out with a round red power button, named "Sign out" for screen readers and on hover.
 */
export function SignOutButton({ label, to = "/sign-in" }: { label?: string; to?: string }) {
  const power = !label;
  return (
    <button
      type="button"
      aria-label={power ? "Sign out" : undefined}
      title={power ? "Sign out" : undefined}
      className={`ml-1 grid cursor-pointer place-items-center rounded-full bg-danger-strong text-white shadow-[0_2px_8px_rgb(180_35_35/0.3)] transition-colors hover:bg-[#8f1b1b] ${power ? "size-9" : "px-3 py-1.5 sm:px-4"}`}
      onClick={async () => {
        await authClient.signOut();
        // A full page load, so nothing from this account stays in the browser's memory.
        window.location.replace(to);
      }}
    >
      {power ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M12 3.5v8" />
          <path d="M7.05 6.6a7.5 7.5 0 1 0 9.9 0" />
        </svg>
      ) : (
        label
      )}
    </button>
  );
}
