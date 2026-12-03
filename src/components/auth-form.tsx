"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setError(null);
    setPending(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: String(form.get("name")),
            email,
            password,
          })
        : await authClient.signIn.email({ email, password });
      if (!result.error) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      setError(result.error.message ?? "That didn't work. Please try again.");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold">
        {isSignUp ? "Create your account" : "Sign in"}
      </h1>
      <form method="post" onSubmit={submit} className="mt-8 space-y-5">
        {isSignUp && (
          <label className="block space-y-1.5 font-semibold">
            <span>Full name</span>
            <input className="field" name="name" autoComplete="name" required />
          </label>
        )}
        <label className="block space-y-1.5 font-semibold">
          <span>Work email</span>
          <input className="field" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Password</span>
          <input
            className="field"
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 10 : undefined}
            aria-describedby={isSignUp ? "password-hint" : undefined}
            required
          />
          {isSignUp && (
            <span id="password-hint" className="block text-sm font-normal text-muted">
              At least 10 characters.
            </span>
          )}
        </label>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="btn w-full" disabled={pending}>
          {isSignUp ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-muted">
        {isSignUp ? "Already have an account? " : "New to the Academy? "}
        <Link
          href={isSignUp ? "/sign-in" : "/sign-up"}
          className="font-semibold text-brand underline"
        >
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
