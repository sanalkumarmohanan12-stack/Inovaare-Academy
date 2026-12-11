"use client";

import { useRouter } from "next/navigation";
import { TeamForm } from "@/components/team/team-form";
import { TO_LIBRARY } from "@/lib/page-transitions";

/** The team details form of the first sign-in: once saved, on to the Library. */
export function SetupForm(props: Omit<Parameters<typeof TeamForm>[0], "submit" | "onSaved">) {
  const router = useRouter();
  return (
    <TeamForm
      {...props}
      submit="Continue to the Library"
      onSaved={() => {
        router.replace("/welcome", { transitionTypes: TO_LIBRARY });
        router.refresh();
      }}
    />
  );
}
