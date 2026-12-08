"use client";

import Link from "next/link";
import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import { join } from "./actions";

export function JoinForm({ token }: { token: string }) {
  const [error, submit, pending] = useActionState(join, null);
  return (
    <form action={submit} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1.5">
        <label htmlFor="join-user-id" className="block font-semibold">
          Choose a user ID
        </label>
        <input
          id="join-user-id"
          className="field"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          minLength={4}
          maxLength={30}
          pattern="[A-Za-z0-9_.]+"
          title="Use letters, numbers, dots and underscores only."
          required
        />
        <p className="text-muted">4 to 30 letters, numbers, dots or underscores.</p>
      </div>
      <PasswordField name="password" label="Choose a password" autoComplete="new-password" />
      <PasswordField name="again" label="The password again" autoComplete="new-password" />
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
        {pending ? "Creating your account…" : "Create my account"}
      </button>
    </form>
  );
}
