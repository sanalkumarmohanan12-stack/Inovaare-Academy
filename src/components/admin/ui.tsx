"use client";

import { useEffect, useId, useRef, useState } from "react";

// Small parts of the admin page.

const PATHS = {
  up: "M6 14.5 12 8.500l6 6",
  down: "m6 9.500 6 6 6-6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5",
  plus: "M12 5v14M5 12h14",
  link: "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  mail: "M3.5 6.5h17v11h-17zM3.5 7l8.5 6.500L20.5 7",
  bell: "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 21h4",
  film: "M3.500 5h17v14h-17zM8 5v14M16 5v14M3.500 9.700H8M3.500 14.300H8M16 9.700h4.500M16 14.300h4.500",
  person: "M8 7.500a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.500 21a7.500 7.500 0 0 1 15 0",
  screen: "M3 4h18v12.500H3zM8.500 20.500h7M12 16.500v4",
  upload: "M12 16V4.500M7 9l5-5 5 5M4 15.500v4.500h16v-4.500",
  question:
    "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9.500 9.300a2.600 2.600 0 1 1 3.800 2.300c-.9.500-1.300 1-1.300 2M12 16.700v.01",
  spark:
    "M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 16v5M16.500 18.500h5",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  lock: "M5 10.500h14V21H5zM8 10.500V7a4 4 0 0 1 8 0v3.500",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  eyeOff:
    "M3 3l18 18M10.600 6.100A9 9 0 0 1 12 6c6 0 9.500 6 9.500 6a16 16 0 0 1-2.700 3.300M6.600 6.600C4 8.300 2.500 12 2.500 12S6 18.500 12 18.500c1.600 0 3-.400 4.300-1.100M9.900 9.900a3 3 0 0 0 4.200 4.200",
  palette:
    "M12 3a9 9 0 0 0 0 18c1.200 0 1.800-.800 1.800-1.700 0-1.200-1-1.500-1-2.600 0-.900.700-1.700 1.700-1.700H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01",
  check: "M4 4h16v16H4zM8 12.300l2.800 2.800L16.200 9.300",
  award:
    "M6.500 9a5.500 5.500 0 1 0 11 0 5.500 5.500 0 1 0-11 0M8.700 13.600 7.500 21l4.500-2.600 4.500 2.600-1.200-7.400",
  close: "M6 6l12 12M18 6 6 18",
  back: "M14.500 6l-6 6 6 6",
} as const;
export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, className = "size-5" }: { name: GlyphName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`${className} shrink-0`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

type IconButtonProps = {
  name: GlyphName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
};

export function IconButton({ name, label, onClick, disabled, danger }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-9 cursor-pointer place-items-center rounded-lg text-muted hover:bg-brand-soft disabled:cursor-default disabled:opacity-30 ${danger ? "hover:text-danger" : "hover:text-accent"}`}
    >
      <Glyph name={name} className="size-4.5" />
    </button>
  );
}

type FieldProps = {
  label: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  max: number;
  placeholder?: string;
  /** Makes it a larger field with this many lines. */
  lines?: number;
  className?: string;
  /** Shows the label only to screen readers. */
  quiet?: boolean;
};

export function Field(props: FieldProps) {
  const { label, hint, value, onChange, max, placeholder, lines, className = "", quiet } = props;
  const id = useId();
  const shared = {
    id,
    value,
    placeholder,
    maxLength: max,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <div className={className}>
      <label htmlFor={id} className={quiet ? "sr-only" : "mb-1 block font-semibold"}>
        {label}
      </label>
      {lines ? (
        <textarea
          {...shared}
          rows={lines}
          className="field block resize-y py-2.5 leading-relaxed"
        />
      ) : (
        <input {...shared} className="field" />
      )}
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** A window above the page. It closes with Escape too. */
export function Dialog({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] rounded-2xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-night/45 backdrop:backdrop-blur-xs ${wide ? "max-w-3xl" : "max-w-xl"}`}
    >
      <div className="p-6 sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={heading} className="text-2xl font-bold">
            {title}
          </h2>
          <IconButton name="close" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

type PickerProps<T extends string> = {
  label: string;
  value: T | null;
  options: Record<T, string>;
  /** Where the pictures are: /studio/<kind>-<name>.svg */
  kind: "thing" | "person" | "place";
  onChange: (value: T) => void;
};

/** Chooses a picture from a grid that opens below it. */
export function PicturePicker<T extends string>(props: PickerProps<T>) {
  const { label, value, options, kind, onChange } = props;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const shape = kind === "place" ? "h-12 w-22 object-cover" : "size-12 object-contain";
  const picture = (name: T) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/studio/${kind}-${name}.svg`}
      alt=""
      loading="lazy"
      className={`${shape} rounded-lg`}
    />
  );
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${value ? options[value] : "none"}`}
        title={label}
        onClick={() => setOpen(!open)}
        className="grid cursor-pointer place-items-center rounded-xl border border-line bg-brand-soft p-1 hover:border-brand"
      >
        {value ? picture(value) : <span className={`${shape} grid place-items-center`}>+</span>}
      </button>
      {open && (
        <div
          role="group"
          aria-label={label}
          className={`absolute top-full left-0 z-20 mt-1 grid max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-xl ${kind === "place" ? "w-82 grid-cols-3" : "w-82 grid-cols-5"}`}
        >
          {(Object.keys(options) as T[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === value}
              onClick={() => {
                onChange(name);
                setOpen(false);
                button.current?.focus();
              }}
              className="flex cursor-pointer flex-col items-center gap-0.5 rounded-lg p-1 text-center text-xs leading-tight hover:bg-brand-soft aria-pressed:bg-brand-soft aria-pressed:font-bold aria-pressed:text-brand-strong"
            >
              {picture(name)}
              {options[name]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
};

export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      className="min-h-10 cursor-pointer rounded-lg border border-field bg-surface px-2"
    >
      {(Object.keys(options) as T[]).map((name) => (
        <option key={name} value={name}>
          {options[name]}
        </option>
      ))}
    </select>
  );
}

/** Changes one item of a list. */
export const replaceAt = <T,>(list: T[], index: number, item: T) =>
  list.map((old, i) => (i === index ? item : old));

/** Moves an item up (-1) or down (1). */
export function moved<T>(list: T[], index: number, by: -1 | 1) {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[to]] = [copy[to], copy[index]];
  return copy;
}
