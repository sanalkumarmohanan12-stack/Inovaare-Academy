import { Fraunces } from "next/font/google";
import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { isProspect } from "@/lib/audience";
import { firstName } from "@/lib/first-name";
import { APP } from "@/lib/page-transitions";
import { getUser } from "@/lib/session";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { NoticeBell } from "./notices/notice-bell";
import { SpaceMark } from "./page-frame";
import { Avatar } from "./profile/avatar";
import { ProfileLink } from "./profile/profile-link";
import { SignOutButton } from "./sign-out-button";
import { TopGreeting } from "./top-greeting";
import { isAdmin } from "@/lib/roles";
import { leadsTeam } from "@/lib/teams";
import styles from "./app-shell.module.css";

/** Header for everything except the sign-in and sign-up pages. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition {...APP}>
      <div className={`${styles.page} flex min-h-dvh flex-col`}>
        <Suspense>
          <SpaceMark />
        </Suspense>
        <header className={`${styles.bar} night`}>
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-4 py-1.5 sm:px-8 xl:px-10">
            <Logo />
            <Suspense fallback={<p className={greeting}>&nbsp;</p>}>
              <Greeting />
            </Suspense>
            <Suspense>
              <AccountNav />
            </Suspense>
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </ViewTransition>
  );
}

/** The welcome is set in a warm serif, apart from the rest of the header. */
const fraunces = Fraunces({ subsets: ["latin"], axes: ["opsz", "SOFT"] });

/** Between the logo and the links, or on a line of its own below them when there is no room. */
const greeting = `${fraunces.className} ${styles.greeting} order-last w-full truncate pb-1 text-xl leading-snug lg:order-none lg:w-auto lg:min-w-0 lg:flex-1 lg:pb-0 lg:text-center lg:text-3xl xl:text-4xl [font-variation-settings:'SOFT'_50]`;

async function Greeting() {
  const user = await getUser();
  if (!user) return null;
  return (
    <p className={greeting}>
      <TopGreeting name={firstName(user.name)} prospect={isProspect(user)} />
    </p>
  );
}

async function AccountNav() {
  const user = await getUser();
  return (
    <nav className={`${styles.links} -ml-3 flex items-center gap-1 font-semibold sm:ml-0 sm:gap-2`}>
      {user && isProspect(user) ? (
        <>
          <NavLinks isAdmin={false} prospect />
          {process.env.CONTACT_URL && (
            <a
              href={process.env.CONTACT_URL}
              target="_blank"
              rel="noreferrer"
              className="whitespace-nowrap rounded-full bg-brand px-3 py-1.5 text-white hover:bg-brand-strong sm:px-4"
            >
              Talk to us
            </a>
          )}
          <SignOutButton label="Leave the tour" to="/explore" />
        </>
      ) : user ? (
        <>
          <NavLinks isAdmin={isAdmin(user.role)} manager={await leadsTeam(user.id)} />
          <NoticeBell userId={user.id} />
          <ProfileLink>
            <Avatar name={user.name} image={user.image} className="size-7 text-xs" />
          </ProfileLink>
          <SignOutButton />
        </>
      ) : (
        <Link href="/sign-in" className="btn">
          Sign in
        </Link>
      )}
    </nav>
  );
}
