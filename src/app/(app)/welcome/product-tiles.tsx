"use client";

import { createContext, use, useEffect, useRef, useState } from "react";
import styles from "./products.module.css";

const Motion = createContext({ paused: false, toggle: () => {} });

/** Lets people stop the icons from moving by themselves. They still move when pointed at. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [paused, setPaused] = useState(false);
  return <Motion value={{ paused, toggle: () => setPaused(!paused) }}>{children}</Motion>;
}

export function MotionToggle() {
  const { paused, toggle } = use(Motion);
  const label = paused ? "Play icon animations" : "Pause icon animations";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={toggle}
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-glow motion-reduce:hidden"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current">
        <path d={paused ? "M7 4.500v15l13-7.500z" : "M6 5h4v14H6zM14 5h4v14h-4z"} />
      </svg>
    </button>
  );
}

const play = (tile: Element) => tile.setAttribute("data-play", "");

export function ProductTiles({ children }: { children: React.ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const { paused } = use(Motion);

  // On arrival the icons play in a wave. After that, one plays every moment or so.
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tiles = [...list.current!.children];
    const wave = tiles.map((tile, i) => setTimeout(() => play(tile), 300 + i * 110));
    let waiting: Element[] = [];
    let timer: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        if (document.hidden) return;
        // Everyone gets a turn before anyone gets a second one.
        if (!waiting.length) waiting = tiles.toSorted(() => Math.random() - 0.5);
        play(waiting.pop()!);
      }, 1500);
    }, 4500);
    return () => {
      wave.forEach(clearTimeout);
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [paused]);

  return (
    <ul ref={list} className={styles.tiles}>
      {children}
    </ul>
  );
}

/** A raised tile that tilts towards the mouse, sinks when pressed, and plays its icon when pointed at. */
export function ProductTile({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  return (
    <li
      className={styles.place}
      onPointerEnter={(event) => play(event.currentTarget)}
      onFocus={(event) => play(event.currentTarget)}
      // Stop at the end of a movement, never half-way through it.
      onAnimationIteration={({ currentTarget: tile }) => {
        if (!tile.matches(":hover, :focus-within")) tile.removeAttribute("data-play");
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const { currentTarget: tile, clientX, clientY } = event;
        const box = tile.getBoundingClientRect();
        // From -1 to 1 across the tile. 0, 0 is flat.
        tile.style.setProperty("--x", (((clientX - box.left) / box.width) * 2 - 1).toFixed(3));
        tile.style.setProperty("--y", (((clientY - box.top) / box.height) * 2 - 1).toFixed(3));
      }}
      onPointerLeave={({ currentTarget: { style } }) => {
        style.removeProperty("--x");
        style.removeProperty("--y");
      }}
    >
      <div className={styles.tile} data-ready={ready}>
        {children}
      </div>
    </li>
  );
}
