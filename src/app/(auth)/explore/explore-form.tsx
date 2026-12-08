"use client";

import Link from "next/link";
import { useActionState } from "react";
import { explore } from "./actions";

type Invite = { token: string; name: string; email: string; company: string };

export function ExploreForm({ invite }: { invite: Invite | null }) {
  const [error, submit, pending] = useActionState(explore, null);
  return (
    <form action={submit} className="mt-6 space-y-4">
      {invite && <input type="hidden" name="invite" value={invite.token} />}
      <label className="block space-y-1.5">
        <span className="block font-semibold">Your name</span>
        <input
          className="field"
          name="name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={invite?.name}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="block font-semibold">Company</span>
        <input
          className="field"
          name="company"
          autoComplete="organization"
          required
          maxLength={120}
          defaultValue={invite?.company}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="block font-semibold">Work email</span>
        <input
          className="field"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={160}
          defaultValue={invite?.email}
        />
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="mayContact" className="mt-1 size-4.5 accent-brand" />
        <span className="text-muted">Inovaare may contact me about its products.</span>
      </label>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}{" "}
          {error.includes("Sign in") && (
            <Link href="/sign-in" className="underline">
              Go to sign in
            </Link>
          )}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Opening…" : "Explore the products"}
      </button>
      <p className="text-center text-sm text-muted">
        No password needed. We only use your details to follow up on your visit.
      </p>
    </form>
  );
}
