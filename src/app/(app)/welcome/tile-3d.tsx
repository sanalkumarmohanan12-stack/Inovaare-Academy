"use client";

import styles from "./products.module.css";

/** A raised tile that tilts towards the mouse and sinks when pressed. */
export function Tile3d({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  return (
    <li
      className={styles.place}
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
