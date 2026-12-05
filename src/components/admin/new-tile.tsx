"use client";

import { useActionState, useState } from "react";
import { createTile } from "@/app/(app)/admin/actions";
import { DRAWINGS, LineIcon } from "../topic-icons";
import { Dialog, Glyph } from "./ui";

const ICONS = Object.keys(DRAWINGS) as (keyof typeof DRAWINGS)[];
const spaced = (name: string) => name.replace(/([A-Z])/g, " $1").toLowerCase();

export function NewTile({ section, name }: { section: "COMPLIANCE" | "PRODUCT"; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 font-semibold text-brand hover:bg-brand-soft"
      >
        <Glyph name="plus" className="size-4.5" />
        New tile
      </button>
      {open && (
        <Dialog title={`New tile in ${name}`} onClose={() => setOpen(false)}>
          <TileForm section={section} />
        </Dialog>
      )}
    </>
  );
}

function TileForm({ section }: { section: string }) {
  const [error, create, busy] = useActionState(createTile, null);
  const [title, setTitle] = useState("");
  return (
    <form action={create} className="text-ink">
      <input type="hidden" name="section" value={section} />
      <label className="block">
        <span className="mb-1 block font-semibold">Name of the training</span>
        <input
          name="name"
          autoFocus
          required
          maxLength={60}
          className="field"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <fieldset className="mt-5">
        <legend className="mb-1 font-semibold">Icon</legend>
        <div className="grid max-h-52 grid-cols-8 gap-1 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-10">
          {ICONS.map((icon) => (
            <label
              key={icon}
              title={spaced(icon)}
              className="relative grid aspect-square cursor-pointer place-items-center rounded-lg text-muted hover:bg-brand-soft has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="icon"
                value={icon}
                aria-label={spaced(icon)}
                defaultChecked={icon === "book"}
                className="sr-only"
              />
              <LineIcon name={icon} className="size-6" />
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="mt-4 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex items-center gap-4">
        <button className="btn" disabled={busy || title.trim().length < 2}>
          {busy ? "Creating…" : "Create"}
        </button>
        <p className="text-sm text-muted">Learners don&apos;t see it until you publish.</p>
      </div>
    </form>
  );
}
