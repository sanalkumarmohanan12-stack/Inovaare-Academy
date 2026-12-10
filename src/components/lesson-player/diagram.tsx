import type { Step } from "./geometry";
import styles from "./player.module.css";
import { plainOf } from "@/lib/rich-text";
import { Rich } from "../rich";

/** When each bullet is mentioned, as a part of the narration from 0 to 1. */
export function mentions({ narration, bullets }: Pick<Step, "narration" | "bullets">) {
  const said = narration.toLowerCase();
  let from = 0;
  return bullets.map((bullet, i) => {
    const name = nameOf(plainOf(bullet)).name.toLowerCase();
    // "Health plan" may only be said as "plan".
    for (const words of [name, name.split(" ").at(-1)!]) {
      const at = said.indexOf(words, from);
      if (at === -1) continue;
      from = at + words.length;
      return at / said.length;
    }
    return Math.max(from / said.length, (i + 0.5) / (bullets.length + 1));
  });
}

export const nameOf = (bullet: string) => {
  const [name, ...description] = bullet.split(" – ");
  return { name, description: description.join(" – ") };
};

type Props = {
  step: Step;
  /** How much of the narration has been heard, or null to show everything. */
  heard: number | null;
};

/** A card's bullets, drawn. Each one appears when the instructor mentions it. */
export function Diagram({ step, heard }: Props) {
  const { bullets, layout } = step;
  const times = mentions(step);
  // Recordings start with a short silence and voices vary, so be a little early.
  const shown = times.map((time) => heard === null || heard >= time - 0.03);
  const latest = heard === null ? -1 : shown.lastIndexOf(true);

  /** A place on the circle, starting at the top. */
  const place = (i: number) => {
    const angle = ((i / bullets.length) * 2 - 0.5) * Math.PI;
    return { x: Number(Math.cos(angle).toFixed(4)), y: Number(Math.sin(angle).toFixed(4)) };
  };
  const onRing = (i: number) => `${50 + 50 * place(i).x} ${50 + 50 * place(i).y}`;

  const items = bullets.map((bullet, i) => {
    const { name, description } = nameOf(bullet);
    const { x, y } = place(i);
    return (
      <li
        key={i}
        data-shown={shown[i] ? "" : undefined}
        data-now={i === latest ? "" : undefined}
        style={layout === "CYCLE" ? { ["--x" as string]: x, ["--y" as string]: y } : undefined}
      >
        {layout === "CYCLE" && <span className={styles.number}>{i + 1}</span>}
        <strong>{name}</strong>
        {description && <span>{description}</span>}
      </li>
    );
  });

  if (layout === "CHAIN") return <ol className={styles.chain}>{items}</ol>;
  if (layout === "GRID") {
    return (
      <ul className={styles.grid} data-count={bullets.length}>
        {items}
      </ul>
    );
  }
  return (
    <div className={styles.cycle}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {bullets.map((bullet, i) => (
          <path
            key={bullet}
            d={`M${onRing(i)}A50 50 0 0 1 ${onRing(i + 1)}`}
            data-shown={shown.every(Boolean) || i < latest ? "" : undefined}
          />
        ))}
      </svg>
      <p aria-hidden="true">
        <Rich html={step.title} />
      </p>
      <ol>{items}</ol>
    </div>
  );
}
