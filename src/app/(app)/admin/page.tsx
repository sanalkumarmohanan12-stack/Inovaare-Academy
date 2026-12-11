import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { BuildWithClaude } from "@/components/admin/build-with-claude";
import { NewTile } from "@/components/admin/new-tile";
import { TileMenu } from "@/components/admin/tile-menu";
import { Glyph } from "@/components/admin/ui";
import { libraryIcon, SubjectIcon } from "@/components/subject-icon";
import { AUDIENCE_IDS, AUDIENCES } from "@/lib/audience";
import { coverOf } from "@/lib/covers";
import { requireAdmin } from "@/lib/session";
import { emailReady } from "@/lib/email";
import { claudeSignInMissing, getConnections } from "@/lib/studio/connections";
import { checkAccount } from "@/lib/studio/heygen";
import { listTiles, type Tile } from "@/lib/studio/training";
import styles from "./tiles.module.css";
import { startTraining } from "./actions";

export const metadata: Metadata = { title: "Admin" };

const outfit = Outfit({ subsets: ["latin"] });

const SECTIONS = [
  { id: "COMPLIANCE", title: "Compliance" },
  { id: "PRODUCT", title: "Product" },
] as const;

function status({ kind, live, changed, disabled }: Tile) {
  if (disabled) return "Disabled";
  if (kind === "protected") return "Locked";
  if (kind === "empty") return "Empty";
  if (!live) return "Draft";
  return changed ? "Live, with new changes" : "Live";
}

/** The library as its authors see it. */
export default async function AdminPage() {
  await requireAdmin();
  const tiles = await listTiles();
  // The color each book has in the library now: a chosen one, or one from its place on its shelf there.
  const covers = new Map<string, ReturnType<typeof coverOf>>();
  SECTIONS.forEach(({ id }, shelf) =>
    tiles
      .filter((t) => t.section === id && !t.hidden && !t.disabled)
      .forEach((t, i) => covers.set(t.id, coverOf(t.cover, i * 3 + shelf * 5))),
  );
  const { claude, heygenVoice } = getConnections();
  const services = [
    { name: "Animated videos", on: true, text: "Ready, with Ava's voice" },
    {
      name: "Claude",
      on: claude,
      text: claude
        ? "Builds trainings from a prompt, writes topics and designs scenes"
        : claudeSignInMissing()
          ? "Not signed in: run `ant auth login` on the server"
          : "Not connected: add ANTHROPIC_API_KEY, or sign in with ant",
    },
    {
      name: "Email",
      on: emailReady(),
      text: emailReady()
        ? "Sends invitations to customers and prospects"
        : "Not set up: invitations are copied or opened in Outlook",
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-4 pt-4 sm:px-8 xl:px-10">
        <div>
          <h1 className="text-2xl font-bold">Create a training</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              href="/admin/people"
              className="btn gap-2"
              title="Give customers the trainings, or send prospects a product tour, with an invitation link"
            >
              <Glyph name="mail" className="size-4.5" />
              Invite Customers &amp; Prospects
            </Link>
            <Link
              href="/admin/notifications"
              className="btn-quiet gap-2"
              title="Announce a new training, or assign one with a due date, by email and the bell"
            >
              <Glyph name="bell" className="size-4.5" />
              Notifications
            </Link>
            <Link
              href="/admin/teams"
              className="btn-quiet gap-2"
              title="Departments, designations, managers and who reports to whom"
            >
              <Glyph name="person" className="size-4.5" />
              Teams
            </Link>
          </div>
          <ul aria-label="Tile colors" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {[
              ["#1d8a4b", "Published"],
              ["#c47a06", "Draft"],
              ["#bd2e2e", "Disabled"],
            ].map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[3px]"
                  style={{ background: color }}
                />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {services.map(({ name, on, text }) => (
            <li key={name} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${on ? "bg-[#2c8a59]" : "border-2 border-field"}`}
              />
              <span>
                <strong>{name}</strong> <span className="text-muted">{text}</span>
              </span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <Suspense fallback={<HeyGenState on={null} text="Checking…" />}>
              <HeyGen />
            </Suspense>
          </li>
        </ul>
      </div>
      <div className={styles.library}>
        {SECTIONS.map(({ id, title }) => (
          <section key={id} aria-labelledby={id} className={styles.section}>
            <div className={styles.heading}>
              <h2 id={id} className="text-xl font-bold">
                {title}
              </h2>
              <div className="flex flex-wrap gap-2">
                <BuildWithClaude
                  section={id}
                  name={title}
                  claude={claude}
                  freeVideos={id !== "PRODUCT" || !heygenVoice}
                />
                <NewTile section={id} name={title} />
              </div>
            </div>
            <ul className={styles.cards}>
              {tiles
                .filter((t) => t.section === id)
                .map((tile) => (
                  <li
                    key={tile.id}
                    className={styles.card}
                    data-state={
                      tile.disabled
                        ? "disabled"
                        : tile.live
                          ? "live"
                          : tile.kind === "studio"
                            ? "draft"
                            : "empty"
                    }
                    title={
                      tile.kind === "protected"
                        ? "This training wasn't made here, so it can't be changed here."
                        : undefined
                    }
                  >
                    <span className={styles.icon}>
                      <SubjectIcon slug={tile.slug} icon={tile.icon} className="size-5.5" />
                    </span>
                    <div className="min-w-0 flex-1 leading-snug">
                      <h3 className={`${outfit.className} ${styles.name} wrap-break-word`}>
                        {tile.kind === "studio" ? (
                          <Link href={`/admin/${tile.slug}`}>{tile.name}</Link>
                        ) : tile.kind === "empty" ? (
                          <form action={startTraining.bind(null, tile.slug)}>
                            <button className="cursor-pointer text-left outline-none after:absolute after:inset-0">
                              {tile.name}
                            </button>
                          </form>
                        ) : (
                          <Link href={`/products/${tile.slug}`}>{tile.name}</Link>
                        )}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <p className="flex items-center gap-1.5 text-sm text-white/85">
                          {tile.disabled ? (
                            <Glyph name="eyeOff" className="size-3.5" />
                          ) : (
                            tile.kind === "protected" && <Glyph name="lock" className="size-3.5" />
                          )}
                          {tile.live && tile.kind === "studio" && !tile.disabled && (
                            <span aria-hidden="true" className="size-2 rounded-full bg-[#7ff0b0]" />
                          )}
                          {status(tile)}
                        </p>
                        <p className="flex w-full items-center gap-1 text-xs text-white/80">
                          <Glyph name="person" className="size-3.5 shrink-0" />
                          <span className="sr-only">Seen by:</span>
                          {tile.audiences.length
                            ? AUDIENCE_IDS.filter((a) => tile.audiences.includes(a))
                                .map((a) => AUDIENCES[a].name)
                                .join(" · ")
                            : "Only admins"}
                        </p>
                        {tile.kind !== "protected" && (
                          // The whole tile opens the editor. This shows that it does.
                          <span aria-hidden="true" className={styles.edit}>
                            <Glyph name="pencil" className="size-3.5" />
                            Edit
                          </span>
                        )}
                      </div>
                    </div>
                    <TileMenu
                      productId={tile.id}
                      name={tile.name}
                      disabled={tile.disabled}
                      cover={(covers.get(tile.id) ?? coverOf(tile.cover, 0)).id}
                      icon={libraryIcon(tile.slug, tile.icon).id}
                      audiences={tile.audiences}
                    />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** HeyGen is asked whether the key works, because a wrong or empty one would only show when a video fails. */
async function HeyGen() {
  const { heygenVoice, heygenVideo } = getConnections();
  if (!heygenVoice)
    return (
      <HeyGenState on={false} text="Not connected: add HEYGEN_API_KEY, or sign in for the plan" />
    );
  const account = await checkAccount();
  if (!account.ok) return <HeyGenState on={false} text={account.problem} />;
  const what = heygenVideo ? "Sanal's voice and videos" : "Sanal's voice only";
  return <HeyGenState on text={account.balance ? `${what}, ${account.balance}` : what} />;
}

function HeyGenState({ on, text }: { on: boolean | null; text: string }) {
  const dot = on ? "bg-[#2c8a59]" : on === false ? "bg-danger-strong" : "border-2 border-field";
  return (
    <>
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
      <span>
        <strong>HeyGen</strong> <span className="text-muted">{text}</span>
      </span>
    </>
  );
}
