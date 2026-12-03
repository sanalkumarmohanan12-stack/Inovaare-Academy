import type { Metadata } from "next";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="mt-7 text-2xl font-semibold">Create your user ID</h1>
      <SignUpForm />
    </>
  );
}
