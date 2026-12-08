"use client";

import { Playfair_Display } from "next/font/google";
import { useId, useState } from "react";
import { COVERS, type CoverId } from "@/lib/covers";
import { ICON_LIBRARY } from "@/lib/icon-library";
import { libraryIcon } from "../subject-icon";
import styles from "./look-picker.module.css";

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700"] });

const GROUPS = [...new Set(ICON_LIBRARY.map((icon) => icon.group))];

type Props = {
  /** The training's name, for the preview. */
  name: string;
  cover: CoverId;
  icon: string;
  onCover: (cover: CoverId) => void;
  onIcon: (icon: string) => void;
};

/**
 * How a training's book looks in the library: its color, and its icon from the icon library. A preview of the book
 * shows the choice.
 */
export function LookPicker({ name, cover, icon, onCover, onIcon }: Props) {
  const [search, setSearch] = useState("");
  const id = useId();
  const chosen = libraryIcon("", icon);
  const words = search.trim().toLowerCase();
  const found = ICON_LIBRARY.filter(
    (i) => !words || `${i.label} ${i.group}`.toLowerCase().includes(words),
  );
  const color = COVERS.find((c) => c.id === cover)!.color;

  return (
    <div className={styles.picker}>
      <div className={styles.preview} aria-hidden="true">
        <div className={styles.book} style={{ "--cover": color } as React.CSSProperties}>
          {/* A small, fixed picture from public/, which needs no optimizing. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/icons/books/${chosen.id}.webp`} alt="" width={96} height={96} />
          <span className={`${playfair.className} ${styles.title}`}>{name.trim() || "Name"}</span>
        </div>
        <p className="mt-2 text-center text-sm text-muted">How it looks in the library</p>
      </div>

      <div className="min-w-0 flex-1">
        <fieldset>
          <legend className="mb-1.5 font-semibold">Book color</legend>
          <div className="flex flex-wrap gap-2">
            {COVERS.map((c) => (
              <label key={c.id} title={c.name} className={styles.swatch}>
                <input
                  type="radio"
                  name={`${id}-cover`}
                  value={c.id}
                  checked={cover === c.id}
                  onChange={() => onCover(c.id)}
                  aria-label={c.name}
                  className="sr-only"
                />
                <span style={{ background: c.color }} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="mb-1.5 font-semibold">
            Icon <span className="font-normal text-muted">– {chosen.label}</span>
          </legend>
          <input
            type="search"
            className="field min-h-10"
            placeholder="Search icons, such as lock, money or health"
            aria-label="Search icons"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className={styles.icons}>
            {found.length === 0 && <p className="p-3 text-muted">No icon has that name.</p>}
            {GROUPS.map((group) => {
              const icons = found.filter((i) => i.group === group);
              if (icons.length === 0) return null;
              return (
                <div key={group}>
                  <p className={styles.group}>{group}</p>
                  <div className={styles.grid}>
                    {icons.map((i) => (
                      <button
                        key={i.id}
                        type="button"
                        title={i.label}
                        aria-label={i.label}
                        aria-pressed={chosen.id === i.id}
                        onClick={() => onIcon(i.id)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/icons/books/${i.id}.webp`}
                          alt=""
                          width={40}
                          height={40}
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
