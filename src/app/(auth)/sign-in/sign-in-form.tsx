"use client";

import { useRouter } from "next/navigation";
import { SIGN_IN } from "@/lib/page-transitions";
import { useState } from "react";
import { PasswordField } from "@/components/password-field";
import { cueTwins } from "@/components/twins/twins-events";
import { authClient } from "@/lib/auth-client";
import { PRODUCT_NAME } from "@/lib/brand";
import { requestGreeting } from "@/lib/novi-greeting";

const COMPANY_FAILED =
  "We couldn't sign you in through your company. Try again, or contact your IT team if it keeps happening.";
const COMPANY_NOT_READY =
  "Company sign-in isn't set up yet. Use your user ID and password for now.";
const NETWORK_ERROR = `We couldn't reach ${PRODUCT_NAME}. Check your connection and try again.`;

type Props = {
  companyReady: boolean;
  companyFailed: boolean;
  /** Where to go once signed in: the Library, or the training a notification's link opened. */
  to: string;
};

export function SignInForm({ companyReady, companyFailed, to }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<"password" | "company" | null>(null);
  const [error, setError] = useState(companyFailed ? COMPANY_FAILED : null);

  /** Runs a sign-in. The buttons stay disabled on success, because the page is about to change. */
  async function run(method: "password" | "company", signIn: () => Promise<string | null>) {
    setError(null);
    setPending(method);
    const message = await signIn().catch(() => NETWORK_ERROR);
    if (message) {
      cueTwins("oops");
      setError(message);
      setPending(null);
    }
  }

  async function withPassword(form: FormData) {
    const id = String(form.get("userId")).trim();
    const password = String(form.get("password"));
    // User IDs can't contain "@", so this can only be an email address.
    const { error } = id.includes("@")
      ? await authClient.signIn.email({ email: id, password })
      : await authClient.signIn.username({ username: id, password });
    if (!error) {
      cueTwins("yay");
      requestGreeting();
      router.push(to, { transitionTypes: SIGN_IN });
      router.refresh();
      return null;
    }
    if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
    if (error.status === 403 && error.message) return error.message;
    if (error.status >= 500) return "Something went wrong on our side. Please try again.";
    return "That user ID and password don't match. Try again.";
  }

  async function withCompany() {
    if (!companyReady) return COMPANY_NOT_READY;
    requestGreeting();
    const { error } = await authClient.signIn.social({
      provider: "company",
      callbackURL: to,
      errorCallbackURL: to === "/welcome" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(to)}`,
    });
    return error ? COMPANY_FAILED : null;
  }

  return (
    <>
      <form
        method="post"
        className="mt-5 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void run("password", () => withPassword(form));
        }}
      >
        <label className="block space-y-1.5">
          <span className="block font-semibold">User ID or email</span>
          <input
            className="field"
            name="userId"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
        <PasswordField name="password" autoComplete="current-password" />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="btn w-full" disabled={pending !== null}>
          {pending === "password" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        or
      </div>
      <button
        type="button"
        className="btn-quiet w-full"
        disabled={pending !== null}
        onClick={() => void run("company", withCompany)}
      >
        {pending === "company" ? "Opening your company sign-in…" : "Sign in with your company"}
      </button>
    </>
  );
}
