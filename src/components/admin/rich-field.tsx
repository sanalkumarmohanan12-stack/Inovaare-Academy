"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cleanRich, FONTS, plainOf } from "@/lib/rich-text";

type Props = {
  label: string;
  hint?: string;
  /** The most characters of words, in the text or in each point. */
  max: number;
  /** The text, or with `points` one entry per point. */
  value: string[];
  onChange: (value: string[]) => void;
  /** Enter starts a new point, up to this many. Without it, the field is one piece of text. */
  points?: number;
  placeholder?: string;
};

const TEXT_COLOURS = [
  ["Dark", "#1f2937"],
  ["Navy", "#0d2a6b"],
  ["Blue", "#2563eb"],
  ["Teal", "#0891b2"],
  ["Green", "#16a34a"],
  ["Orange", "#ea580c"],
  ["Red", "#dc2626"],
  ["Purple", "#7c3aed"],
  ["Grey", "#6b7280"],
  ["White", "#ffffff"],
] as const;

const BACKGROUNDS = [
  ["Yellow", "#fef08a"],
  ["Green", "#bbf7d0"],
  ["Blue", "#bfdbfe"],
  ["Pink", "#fbcfe8"],
  ["Orange", "#fed7aa"],
  ["Grey", "#e5e7eb"],
  ["Navy", "#0d2a6b"],
  ["Red", "#dc2626"],
] as const;

const FONT_CHOICES = [
  ["Default font", "inherit"],
  ["Serif", FONTS.serif],
  ["Typewriter", FONTS.mono],
  ["Handwriting", FONTS.hand],
] as const;

/** The browser's sizes 1 to 7. "3" is the normal size. */
const SIZE_CHOICES = [
  ["Small", "2"],
  ["Normal size", "3"],
  ["Large", "4"],
  ["Larger", "5"],
  ["Largest", "6"],
] as const;

const escapeText = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * A field for short text that can be formatted, as in a word processor: bold, italic, underline, strikethrough, a font,
 * a size, a text colour and a background. Shift+Enter starts a new line. What it gives is cleaned (rich-text.ts).
 */
export function RichField({ label, hint, max, value, onChange, points, placeholder }: Props) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  /** The value that is in the field, so that the page's copy of it doesn't write over the cursor. */
  const shown = useRef<string | null>(null);
  /** Where the cursor or selection was, for the menus that take the focus away. */
  const saved = useRef<Range | null>(null);
  const [long, setLong] = useState<number[]>([]);
  const [menu, setMenu] = useState<"colour" | "background" | null>(null);

  const htmlOf = (lines: string[]) =>
    points
      ? (lines.length ? lines : [""]).map((l) => `<div>${cleanRich(l) || "<br>"}</div>`).join("")
      : cleanRich(lines[0] ?? "");

  useEffect(() => {
    const key = JSON.stringify(value);
    if (key === shown.current || !box.current) return;
    shown.current = key;
    box.current.innerHTML = htmlOf(value);
    // Only a new value from outside writes the field again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Remember the selection while it is in the field.
  useEffect(() => {
    const keep = () => {
      const selection = document.getSelection();
      if (!selection?.rangeCount || !box.current) return;
      const range = selection.getRangeAt(0);
      if (box.current.contains(range.commonAncestorContainer)) saved.current = range.cloneRange();
    };
    document.addEventListener("selectionchange", keep);
    return () => document.removeEventListener("selectionchange", keep);
  }, []);

  /** What the field holds: the text, or each point. */
  function read() {
    const element = box.current!;
    if (!points) return [cleanRich(element.innerHTML)];
    const lines: string[] = [];
    let loose = "";
    for (const node of element.childNodes) {
      if (node instanceof HTMLElement && (node.tagName === "DIV" || node.tagName === "P")) {
        if (loose) lines.push(loose);
        loose = "";
        lines.push(node.innerHTML);
      } else {
        loose += node instanceof Element ? node.outerHTML : escapeText(node.textContent ?? "");
      }
    }
    if (loose) lines.push(loose);
    const clean = lines.map(cleanRich).slice(0, points);
    // An empty field is no points.
    return clean.length === 1 && !clean[0] ? [] : clean;
  }

  function changed() {
    // Each point is a line of its own, also the first one typed into an empty field.
    const element = box.current;
    const loose = [...(element?.childNodes ?? [])].some(
      (node) =>
        !(node instanceof HTMLElement && (node.tagName === "DIV" || node.tagName === "P")) &&
        (node.textContent ?? "") !== "",
    );
    if (points && loose && element === document.activeElement) {
      document.execCommand("formatBlock", false, "div");
    }
    const next = read();
    const tooLong = next.flatMap((line, i) => (plainOf(line).length > max ? [i] : []));
    setLong(tooLong);
    // Too long isn't kept until it is shorter.
    if (tooLong.length > 0) return;
    shown.current = JSON.stringify(next);
    onChange(next);
  }

  /** Formats the selection, or what is typed next. */
  function format(command: string, argument?: string) {
    const element = box.current;
    if (!element) return;
    const selection = document.getSelection();
    const inside =
      selection?.rangeCount && element.contains(selection.getRangeAt(0).commonAncestorContainer);
    if (!inside) {
      element.focus();
      if (saved.current) {
        selection?.removeAllRanges();
        selection?.addRange(saved.current);
      }
    }
    // Colours, fonts and sizes as styles, which rich-text.ts keeps.
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(command, false, argument);
    changed();
  }

  const plainLength = points ? 0 : plainOf(value[0] ?? "").length;

  return (
    <div>
      <p id={`${id}-label`} className="mb-1 font-semibold">
        {label}
      </p>
      <div className="rounded-xl border border-line bg-surface focus-within:border-brand">
        <div
          role="toolbar"
          aria-label={`Format ${label}`}
          className="flex flex-wrap items-center gap-1 border-b border-line px-1.5 py-1"
        >
          <Tool label="Bold (Cmd+B)" onClick={() => format("bold")}>
            <b>B</b>
          </Tool>
          <Tool label="Italic (Cmd+I)" onClick={() => format("italic")}>
            <i className="font-serif">I</i>
          </Tool>
          <Tool label="Underline (Cmd+U)" onClick={() => format("underline")}>
            <u>U</u>
          </Tool>
          <Tool label="Strikethrough" onClick={() => format("strikeThrough")}>
            <s>S</s>
          </Tool>
          <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />
          <select
            aria-label="Font"
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) format("fontName", event.target.value);
              event.target.value = "";
            }}
            className="h-8 cursor-pointer rounded-md bg-transparent px-1 text-sm hover:bg-brand-soft"
          >
            <option value="" disabled>
              Font
            </option>
            {FONT_CHOICES.map(([name, family]) => (
              <option key={name} value={family}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Size"
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) format("fontSize", event.target.value);
              event.target.value = "";
            }}
            className="h-8 cursor-pointer rounded-md bg-transparent px-1 text-sm hover:bg-brand-soft"
          >
            <option value="" disabled>
              Size
            </option>
            {SIZE_CHOICES.map(([name, size]) => (
              <option key={name} value={size}>
                {name}
              </option>
            ))}
          </select>
          <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />
          <Palette
            label="Text colour"
            open={menu === "colour"}
            onOpen={(open) => setMenu(open ? "colour" : null)}
            icon={
              <span className="flex flex-col items-center leading-none">
                <span className="font-bold">A</span>
                <span className="mt-0.5 h-1 w-4 rounded-sm bg-[#dc2626]" />
              </span>
            }
            colours={TEXT_COLOURS}
            none="Automatic"
            onPick={(colour) => {
              setMenu(null);
              format("foreColor", colour ?? "inherit");
            }}
          />
          <Palette
            label="Background colour"
            open={menu === "background"}
            onOpen={(open) => setMenu(open ? "background" : null)}
            icon={
              <span className="flex flex-col items-center leading-none">
                <span className="rounded-sm bg-[#fef08a] px-0.5 font-bold text-ink">A</span>
                <span className="mt-0.5 h-1 w-4 rounded-sm bg-[#fef08a]" />
              </span>
            }
            colours={BACKGROUNDS}
            none="No background"
            onPick={(colour) => {
              setMenu(null);
              format("hiliteColor", colour ?? "transparent");
            }}
          />
          <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />
          <Tool label="Clear the formatting" onClick={() => format("removeFormat")}>
            <span className="text-sm">
              T<sub className="text-[0.6rem]">✕</sub>
            </span>
          </Tool>
        </div>
        <div
          ref={box}
          role="textbox"
          aria-multiline={points ? true : undefined}
          aria-labelledby={`${id}-label`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          contentEditable
          suppressContentEditableWarning
          data-placeholder={placeholder ?? ""}
          onInput={changed}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            if (event.shiftKey) {
              // A new line in the same text or point.
              event.preventDefault();
              document.execCommand("insertLineBreak");
              changed();
              return;
            }
            const full = points && box.current && box.current.childElementCount >= points;
            if (!points || full) event.preventDefault();
          }}
          onPaste={(event) => {
            // Pasted formatting is cleaned, and anything else is left out.
            event.preventDefault();
            const html = event.clipboardData.getData("text/html");
            const text = event.clipboardData.getData("text/plain");
            if (html) document.execCommand("insertHTML", false, cleanRich(html));
            else document.execCommand("insertText", false, text);
          }}
          className={`min-h-11 rounded-b-xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap outline-none empty:before:text-muted empty:before:content-[attr(data-placeholder)] ${
            points
              ? "min-h-24 [&>div]:relative [&>div]:pl-4 [&>div]:before:absolute [&>div]:before:left-0 [&>div]:before:text-muted [&>div]:before:content-['•']"
              : ""
          }`}
        />
      </div>
      <p id={`${id}-hint`} className="mt-1 flex gap-3 text-sm text-muted">
        <span className="mr-auto">{hint}</span>
        {!points && (
          <span className={`tabular-nums ${plainLength > max ? "text-danger" : ""}`}>
            {plainLength}/{max}
          </span>
        )}
      </p>
      {long.length > 0 && (
        <p role="alert" className="mt-1 text-sm font-semibold text-danger">
          {points
            ? `Point ${long.map((i) => i + 1).join(", ")} is longer than ${max} characters.`
            : `This is longer than ${max} characters.`}{" "}
          It isn&apos;t saved until it is shorter.
        </p>
      )}
    </div>
  );
}

function Tool({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      // Keep the selection in the field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-brand-soft"
    >
      {children}
    </button>
  );
}

function Palette({
  label,
  open,
  onOpen,
  icon,
  colours,
  none,
  onPick,
}: {
  label: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  icon: ReactNode;
  colours: readonly (readonly [string, string])[];
  none: string;
  onPick: (colour: string | null) => void;
}) {
  return (
    <div className="relative">
      <Tool label={label} onClick={() => onOpen(!open)}>
        {icon}
      </Tool>
      {open && (
        <div
          role="group"
          aria-label={label}
          className="absolute top-9 left-0 z-20 w-56 rounded-xl border border-line bg-surface p-2.5 shadow-lg"
        >
          <div className="grid grid-cols-5 gap-1.5">
            {colours.map(([name, colour]) => (
              <button
                key={colour}
                type="button"
                title={name}
                aria-label={name}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(colour)}
                className="size-8 cursor-pointer rounded-md border border-line hover:scale-110"
                style={{ background: colour }}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(null)}
              className="cursor-pointer font-semibold text-accent"
            >
              {none}
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 text-muted">
              Other
              <input
                type="color"
                className="size-7 cursor-pointer"
                onChange={(event) => onPick(event.target.value)}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
