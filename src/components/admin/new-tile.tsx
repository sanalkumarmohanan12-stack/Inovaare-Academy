"use client";

import { useActionState, useState } from "react";
import { createTile } from "@/app/(app)/admin/actions";
import type { CoverId } from "@/lib/covers";
import { LookPicker } from "./look-picker";
import { Dialog, Glyph } from "./ui";

export function NewTile({ section, name }: { section: "COMPLIANCE" | "PRODUCT"; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 font-semibold text-brand-ink hover:bg-[#e2eafb]"
      >
        <Glyph name="plus" className="size-4.5" />
        New tile
      </button>
      {open && (
        <Dialog title={`New tile in ${name}`} onClose={() => setOpen(false)} wide>
          <TileForm section={section} />
        </Dialog>
      )}
    </>
  );
}

function TileForm({ section }: { section: string }) {
  const [error, create, busy] = useActionState(createTile, null);
  const [title, setTitle] = useState("");
  const [cover, setCover] = useState<CoverId>("royal");
  const [icon, setIcon] = useState("book");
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
      <input type="hidden" name="cover" value={cover} />
      <input type="hidden" name="icon" value={icon} />
      <div className="mt-5">
        <LookPicker name={title} cover={cover} icon={icon} onCover={setCover} onIcon={setIcon} />
      </div>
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
