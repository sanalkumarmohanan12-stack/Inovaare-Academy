import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { NewTile } from "@/components/admin/new-tile";
import { Glyph } from "@/components/admin/ui";
import { SubjectIcon } from "@/components/subject-icon";
import { requireAdmin } from "@/lib/session";
import { getConnections } from "@/lib/studio/connections";
import { checkAccount } from "@/lib/studio/heygen";
import { listTiles, type Tile } from "@/lib/studio/training";
import styles from "../welcome/library.module.css";
import { startTraining } from "./actions";

export const metadata: Metadata = { title: "Admin" };

const outfit = Outfit({ subsets: ["latin"] });

const SECTIONS = [
  { id: "COMPLIANCE", title: "Compliance" },
  { id: "PRODUCT", title: "Product" },
] as const;

function status({ kind, live, changed }: Tile) {
  if (kind === "protected") return "Protected";
  if (kind === "empty") return "Empty – click to start";
  if (!live) return "Draft";
  return changed ? "Live, with new changes" : "Live";
}

/** The library as its authors see it. */
export default async function AdminPage() {
  await requireAdmin();
  const tiles = await listTiles();
  const { claude } = getConnections();
  const services = [
    { name: "Animated videos", on: true, text: "Ready, with Ava's voice" },
    {
      name: "Claude",
      on: claude,
      text: claude
        ? "Writes subsections and designs scenes"
        : "Not connected: add ANTHROPIC_API_KEY, or sign in with ant",
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-4 pt-4 sm:px-8 xl:px-10">
        <div>
          <h1 className="text-2xl font-bold">Create a training</h1>
          <p className="text-muted">Choose a tile to work on it, or add a new one.</p>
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
              <NewTile section={id} name={title} />
            </div>
            <ul className={styles.cards}>
              {tiles
                .filter((t) => t.section === id)
                .map((tile) => (
                  <li
                    key={tile.id}
                    className={styles.card}
                    data-ready={tile.kind === "studio"}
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
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-white/85">
                        {tile.kind === "protected" && <Glyph name="lock" className="size-3.5" />}
                        {tile.live && tile.kind === "studio" && (
                          <span aria-hidden="true" className="size-2 rounded-full bg-[#7ff0b0]" />
                        )}
                        {status(tile)}
                      </p>
                    </div>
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
  const dot = on ? "bg-[#2c8a59]" : on === false ? "bg-danger" : "border-2 border-field";
  return (
    <>
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
      <span>
        <strong>HeyGen</strong> <span className="text-muted">{text}</span>
      </span>
    </>
  );
}
