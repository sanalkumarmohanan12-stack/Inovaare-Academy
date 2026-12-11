"use client";

import { useRouter } from "next/navigation";
import { SIGN_IN } from "@/lib/page-transitions";
import { useState } from "react";
import { PasswordField } from "@/components/password-field";
import { authClient } from "@/lib/auth-client";
import { PRODUCT_NAME } from "@/lib/brand";
import { requestGreeting } from "@/lib/novi-greeting";

export function SignUpForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signUp.email({
        name: String(form.get("name")),
        email: String(form.get("email")),
        username: String(form.get("userId")),
        password: String(form.get("password")),
      });
      if (!result.error) {
        requestGreeting();
        router.push("/welcome", { transitionTypes: SIGN_IN });
        router.refresh();
        return;
      }
      setError(
        result.error.code === "USERNAME_IS_ALREADY_TAKEN"
          ? "That user ID is taken. Try another."
          : (result.error.message ?? "We couldn't create your account. Please try again."),
      );
    } catch {
      setError(`We couldn't reach ${PRODUCT_NAME}. Check your connection and try again.`);
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={submit} className="mt-5 space-y-5">
      <label className="block space-y-1.5">
        <span className="block font-semibold">Full name</span>
        <input className="field" name="name" autoComplete="name" required />
      </label>
      <label className="block space-y-1.5">
        <span className="block font-semibold">Work email</span>
        <input
          className="field"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@inovaare.com"
          required
        />
      </label>
      <div className="space-y-1.5">
        <label htmlFor="new-user-id" className="block font-semibold">
          User ID
        </label>
        <input
          id="new-user-id"
          className="field"
          name="userId"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          minLength={4}
          maxLength={30}
          pattern="[A-Za-z0-9_.]+"
          title="Use letters, numbers, dots and underscores only."
          aria-describedby="new-user-id-hint"
          required
        />
        <p id="new-user-id-hint" className="text-muted">
          4 to 30 letters, numbers, dots or underscores.
        </p>
      </div>
      <PasswordField
        name="password"
        autoComplete="new-password"
        minLength={10}
        hint="At least 10 characters."
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
