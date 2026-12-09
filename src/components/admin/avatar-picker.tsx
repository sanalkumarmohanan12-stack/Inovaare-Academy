"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { avatarGroups, avatarLooks } from "@/app/(app)/admin/actions";
import type { Avatar } from "@/lib/studio/draft";
import type { AvatarGroup, AvatarLook } from "@/lib/studio/heygen";
import { Dialog, Glyph } from "./ui";

const FAILED = "That didn't work. Check your connection, and try again.";

/** The avatar an instructor video is made with, and the button that changes it. */
export function AvatarChoice({
  avatar,
  onChange,
}: {
  avatar: Avatar | undefined;
  onChange: (avatar: Avatar | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl bg-canvas p-3">
      <span className="w-36 shrink-0">
        <Picture src={avatar?.image ?? null} />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">
          {avatar ? `${avatar.name} · ${avatar.look}` : "Sanal · the approved look"}
        </p>
        <p className="text-sm text-muted">
          {avatar?.voice
            ? "Speaks with this avatar's own HeyGen voice."
            : "Speaks with Sanal's approved voice."}
        </p>
        {avatar && (
          <button
            type="button"
            className="mt-1 cursor-pointer text-sm font-semibold text-accent hover:underline"
            onClick={() => onChange(undefined)}
          >
            Use the approved look again
          </button>
        )}
      </div>
      <button type="button" className="btn-quiet gap-2" onClick={() => setOpen(true)}>
        <Glyph name="person" className="size-4.5" />
        Choose the avatar
      </button>
      {open && (
        <AvatarPicker
          current={avatar?.id ?? null}
          onClose={() => setOpen(false)}
          onPick={(picked) => {
            onChange(picked);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

type Shelf = { groups: AvatarGroup[]; next: string | null; loaded: boolean };
const EMPTY: Shelf = { groups: [], next: null, loaded: false };

/** Your own avatars and HeyGen's, then the looks of the one you open. */
function AvatarPicker({
  current,
  onClose,
  onPick,
}: {
  current: string | null;
  onClose: () => void;
  onPick: (avatar: Avatar) => void;
}) {
  const [mine, setMine] = useState(true);
  const [shelves, setShelves] = useState<{ mine: Shelf; heygen: Shelf }>({
    mine: EMPTY,
    heygen: EMPTY,
  });
  const [group, setGroup] = useState<{ avatar: AvatarGroup; mine: boolean } | null>(null);
  const [looks, setLooks] = useState<AvatarLook[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const shelf = mine ? shelves.mine : shelves.heygen;

  /** Puts HeyGen's answer on a shelf. */
  function fill(
    own: boolean,
    token: string | undefined,
    answer: Awaited<ReturnType<typeof avatarGroups>>,
  ) {
    if ("problem" in answer) return setError(answer.problem ?? FAILED);
    setShelves((all) => {
      const key = own ? "mine" : "heygen";
      const before = token ? all[key].groups : [];
      return {
        ...all,
        [key]: { groups: [...before, ...answer.groups], next: answer.next, loaded: true },
      };
    });
  }

  function loadGroups(own: boolean, token?: string) {
    setBusy(true);
    setError(null);
    avatarGroups(own, token)
      .then(
        (answer) => fill(own, token, answer),
        () => setError(FAILED),
      )
      .finally(() => setBusy(false));
  }

  // Your own avatars, as soon as the window opens.
  useEffect(() => {
    let live = true;
    avatarGroups(true)
      .then(
        (answer) => live && fill(true, undefined, answer),
        () => live && setError(FAILED),
      )
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, []);

  async function openGroup(avatar: AvatarGroup) {
    setGroup({ avatar, mine });
    setLooks(null);
    setBusy(true);
    setError(null);
    try {
      const answer = await avatarLooks(avatar.id);
      if ("problem" in answer) setError(answer.problem ?? FAILED);
      else setLooks(answer.looks);
    } catch {
      setError(FAILED);
    }
    setBusy(false);
  }

  const tab = (own: boolean, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mine === own}
      className={`cursor-pointer border-b-2 px-3 py-2 font-semibold ${mine === own ? "border-brand text-accent" : "border-transparent text-muted hover:text-ink"}`}
      onClick={() => {
        setGroup(null);
        setError(null);
        setMine(own);
        if (!(own ? shelves.mine : shelves.heygen).loaded) loadGroups(own);
      }}
    >
      {label}
    </button>
  );

  return (
    <Dialog title={group ? group.avatar.name : "Choose the avatar"} onClose={onClose} wide>
      {group ? (
        <>
          <button
            type="button"
            className="mb-3 flex cursor-pointer items-center gap-1 font-semibold text-accent hover:underline"
            onClick={() => {
              setGroup(null);
              setError(null);
            }}
          >
            <Glyph name="back" className="size-4.5" /> All avatars
          </button>
          <p className="mb-3 text-muted">
            Choose a look. The video is made with it when you press <strong>Make the video</strong>,
            and that uses HeyGen credit.
          </p>
          {looks && (
            <ul className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3">
              {looks.map((look) => (
                <li key={look.id}>
                  <button
                    type="button"
                    disabled={!!look.problem}
                    aria-pressed={look.id === current}
                    onClick={() =>
                      onPick({
                        id: look.id,
                        name: group.avatar.name.slice(0, 120),
                        look: look.name.slice(0, 120),
                        image: look.image,
                        voice: look.voice,
                      })
                    }
                    className={`group w-full cursor-pointer rounded-xl border-2 p-1.5 text-left disabled:cursor-not-allowed disabled:opacity-55 ${look.id === current ? "border-brand bg-brand-soft" : "border-line enabled:hover:border-brand"}`}
                  >
                    <Picture src={look.image} />
                    <span className="mt-1.5 block px-1 text-sm leading-snug font-semibold">
                      {look.name}
                      {look.id === current && " ✓"}
                    </span>
                    {look.problem && (
                      <span className="block px-1 text-xs leading-snug text-muted">
                        {look.problem}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <div role="tablist" className="mb-4 flex gap-2 border-b border-line">
            {tab(true, "Your avatars")}
            {tab(false, "HeyGen's avatars")}
          </div>
          {shelf.loaded && shelf.groups.length === 0 && (
            <p className="text-muted">
              {mine
                ? "There are no avatars in your HeyGen account yet. You make them on heygen.com."
                : "HeyGen has no avatars to show."}
            </p>
          )}
          <ul className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-4">
            {shelf.groups.map((avatar) => (
              <li key={avatar.id}>
                <button
                  type="button"
                  onClick={() => openGroup(avatar)}
                  className="w-full cursor-pointer rounded-xl border-2 border-line p-1.5 text-left hover:border-brand"
                >
                  <Picture src={avatar.image} />
                  <span className="mt-1.5 block px-1 leading-snug font-semibold">
                    {avatar.name}
                  </span>
                  <span className="block px-1 text-sm text-muted">
                    {avatar.looks} {avatar.looks === 1 ? "look" : "looks"}
                  </span>
                </button>
              </li>
            ))}
            {shelf.next && (
              <li className="col-span-full text-center">
                <button
                  type="button"
                  className="btn-quiet"
                  disabled={busy}
                  onClick={() => loadGroups(mine, shelf.next ?? undefined)}
                >
                  Show more avatars
                </button>
              </li>
            )}
          </ul>
        </>
      )}
      <p role="status" className={`mt-3 ${error ? "font-semibold text-danger" : "text-muted"}`}>
        {error ?? (busy ? "Asking HeyGen…" : "")}
      </p>
    </Dialog>
  );
}

/** HeyGen's pictures are made small by the app's image service; any others are shown as they are. */
const fromHeyGen = (src: string) => {
  try {
    return new URL(src).hostname.endsWith(".heygen.ai");
  } catch {
    return false;
  }
};

function Picture({ src }: { src: string | null }) {
  // Some of HeyGen's picture links don't work. Then the person icon shows instead.
  const [broken, setBroken] = useState<string | null>(null);
  const shown = src && src !== broken ? src : null;
  return (
    <span className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-canvas">
      {shown && fromHeyGen(shown) ? (
        <Image
          src={shown}
          alt=""
          fill
          sizes="240px"
          className="object-cover object-top"
          onError={() => setBroken(shown)}
        />
      ) : shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shown}
          alt=""
          loading="lazy"
          className="size-full object-cover object-top"
          onError={() => setBroken(shown)}
        />
      ) : (
        <Glyph name="person" className="size-8 text-muted" />
      )}
    </span>
  );
}
