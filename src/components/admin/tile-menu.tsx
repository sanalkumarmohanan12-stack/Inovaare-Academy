"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { renameTile, saveLook, setAudiences, setDisabled } from "@/app/(app)/admin/actions";
import type { CoverId } from "@/lib/covers";
import { LookPicker } from "./look-picker";
import { Dialog, Glyph } from "./ui";

type Props = {
  productId: string;
  name: string;
  disabled: boolean;
  /** The book's color and icon in the library now. */
  cover: CoverId;
  icon: string;
  /** Who sees it: EMPLOYEE, CUSTOMER, PROSPECT. */
  audiences: string[];
};

const WHO = [
  {
    id: "EMPLOYEE",
    name: "Employees",
    text: "Inovaare's people. With the final assessment and certificate.",
  },
  {
    id: "CUSTOMER",
    name: "Customers",
    text: "People at customer companies. With the final assessment and certificate.",
  },
  {
    id: "PROSPECT",
    name: "Prospects",
    text: "People touring the products. Without the final assessment or certificate.",
  },
];

const FAILED = "That didn't work. Check your connection, and try again.";

/**
 * The menu of a tile: how its book looks in the library, and whether learners see it. Neither changes what is in the
 * training, so imported tiles have it too. Nothing is ever deleted here.
 */
export function TileMenu({ productId, name, disabled, cover, icon, audiences }: Props) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"rename" | "look" | "who" | "disable" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  // The menu closes on a click elsewhere, and with Escape.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  function show(on: boolean) {
    setError(null);
    start(async () => {
      try {
        await setDisabled(productId, !on);
        setDialog(null);
      } catch {
        setError(FAILED);
      }
    });
  }

  const item =
    "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left font-semibold hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none";

  return (
    <div ref={box} className="relative z-10 -mr-1 self-start" data-open={open || undefined}>
      <button
        type="button"
        aria-label={`More for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid size-9 cursor-pointer place-items-center rounded-lg text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
      >
        <Glyph name="more" className="size-5" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 mt-1 w-60 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              setDialog("rename");
            }}
          >
            <Glyph name="pencil" className="size-4.5 text-brand" />
            Rename
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              setDialog("look");
            }}
          >
            <Glyph name="palette" className="size-4.5 text-brand" />
            Change look
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              setDialog("who");
            }}
          >
            <Glyph name="person" className="size-4.5 text-brand" />
            Who sees it
          </button>
          {disabled ? (
            <button
              type="button"
              role="menuitem"
              className={item}
              disabled={busy}
              onClick={() => {
                setOpen(false);
                show(true);
              }}
            >
              <Glyph name="eye" className="size-4.5 text-brand" />
              Show in the Library
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                setError(null);
                setDialog("disable");
              }}
            >
              <Glyph name="eyeOff" className="size-4.5 text-[#a3292c]" />
              Disable in the Library
            </button>
          )}
        </div>
      )}
      {error && !dialog && (
        <p
          role="alert"
          className="absolute top-full right-0 mt-1 w-60 rounded-lg bg-surface px-3 py-2 text-sm font-semibold text-[#a3292c] shadow-xl"
        >
          {error}
        </p>
      )}

      {dialog === "disable" && (
        <Dialog title={`Disable ${name}?`} onClose={() => setDialog(null)}>
          <p className="leading-relaxed">
            Learners no longer see this training in the Library, in search or on their dashboard.
            Nothing is deleted: their progress and certificates are kept, and the tile stays here.
            You can show it again at any time.
          </p>
          {error && (
            <p role="alert" className="mt-3 font-semibold text-[#a3292c]">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="btn" disabled={busy} onClick={() => show(false)}>
              {busy ? "Disabling…" : "Disable"}
            </button>
            <button type="button" className="btn-quiet" onClick={() => setDialog(null)}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "who" && (
        <Dialog title={`Who sees ${name}`} onClose={() => setDialog(null)}>
          <AudienceForm productId={productId} first={audiences} onDone={() => setDialog(null)} />
        </Dialog>
      )}
      {dialog === "rename" && (
        <Dialog title="Rename the training" onClose={() => setDialog(null)}>
          <RenameForm productId={productId} name={name} onDone={() => setDialog(null)} />
        </Dialog>
      )}
      {dialog === "look" && (
        <Dialog title={`How ${name} looks`} onClose={() => setDialog(null)} wide>
          <LookForm
            productId={productId}
            name={name}
            first={{ cover, icon }}
            onDone={() => setDialog(null)}
          />
        </Dialog>
      )}
    </div>
  );
}

function LookForm({
  productId,
  name,
  first,
  onDone,
}: {
  productId: string;
  name: string;
  first: { cover: CoverId; icon: string };
  onDone: () => void;
}) {
  const [cover, setCover] = useState(first.cover);
  const [icon, setIcon] = useState(first.icon);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const same = cover === first.cover && icon === first.icon;
  return (
    <div className="text-ink">
      <LookPicker name={name} cover={cover} icon={icon} onCover={setCover} onIcon={setIcon} />
      {error && (
        <p role="alert" className="mt-4 font-semibold text-[#a3292c]">
          {error}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          className="btn"
          disabled={busy || same}
          onClick={() =>
            start(async () => {
              try {
                await saveLook(productId, cover, icon);
                onDone();
              } catch {
                setError(FAILED);
              }
            })
          }
        >
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function RenameForm({
  productId,
  name,
  onDone,
}: {
  productId: string;
  name: string;
  onDone: () => void;
}) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const trimmed = value.trim();
  return (
    <form
      className="text-ink"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          try {
            const problem = await renameTile(productId, trimmed);
            if (problem) setError(problem);
            else onDone();
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <label className="block">
        <span className="mb-1 block font-semibold">Name of the training</span>
        <input
          autoFocus
          required
          maxLength={60}
          className="field"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onFocus={(event) => event.target.select()}
        />
      </label>
      <p className="mt-2 text-sm text-muted">
        Learners see the new name in the Library and on the training&apos;s pages. Its link stays
        the same, and certificates already given keep the old name.
      </p>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-[#a3292c]">
          {error}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <button className="btn" disabled={busy || trimmed.length < 2 || trimmed === name}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AudienceForm({
  productId,
  first,
  onDone,
}: {
  productId: string;
  first: string[];
  onDone: () => void;
}) {
  const [chosen, setChosen] = useState(first);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const same = chosen.length === first.length && chosen.every((a) => first.includes(a));
  return (
    <form
      className="text-ink"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          try {
            await setAudiences(productId, chosen);
            onDone();
          } catch {
            setError(FAILED);
          }
        });
      }}
    >
      <fieldset>
        <legend className="mb-3 text-muted">
          Tick who finds this training in their Learning Studio.
        </legend>
        <div className="grid gap-2">
          {WHO.map((who) => (
            <label
              key={who.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/50"
            >
              <input
                type="checkbox"
                className="mt-1 size-4.5 accent-brand"
                checked={chosen.includes(who.id)}
                onChange={(event) =>
                  setChosen(
                    event.target.checked ? [...chosen, who.id] : chosen.filter((a) => a !== who.id),
                  )
                }
              />
              <span>
                <span className="block font-semibold">{who.name}</span>
                <span className="block text-sm text-muted">{who.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {chosen.length === 0 && (
        <p className="mt-3 text-sm text-muted">With nobody ticked, only admins see it here.</p>
      )}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-[#a3292c]">
          {error}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <button className="btn" disabled={busy || same}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
