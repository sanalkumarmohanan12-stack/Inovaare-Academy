"use client";

import { useState } from "react";

type Series = { id: string; name: string; color: string; values: number[] };
type Props = {
  /** One label per day, such as "Dec 7". */
  days: string[];
  series: Series[];
  /** What the bars count, for the table and tooltips: "topic" makes "1 topic", "2 topics". */
  unit: string;
};

const W = 720;
const H = 220;
const PAD = { top: 10, right: 8, bottom: 26, left: 30 };
const GAP = 2;

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** A nice top for the axis, and the ticks under it. */
function scaleOf(max: number) {
  const top = max <= 4 ? 4 : max <= 8 ? 8 : Math.ceil(max / 5) * 5;
  return { top, ticks: [0, top / 2, top] };
}

/** Topics finished on each day, stacked by training, with a tooltip for each day. */
export function DayBars({ days, series, unit }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const totals = days.map((_, i) => series.reduce((n, s) => n + s.values[i], 0));
  const { top, ticks } = scaleOf(Math.max(...totals, 1));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const step = plotW / days.length;
  const barW = Math.max(4, Math.min(18, step - 6));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  return (
    <div className="relative">
      {series.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm"
                style={{ background: s.color }}
              />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${unit}s finished each day`}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? "#c2c9d6" : "#e7ebf1"}
              strokeWidth="1"
            />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
              {t}
            </text>
          </g>
        ))}
        {days.map((day, i) => {
          const x = PAD.left + step * i + (step - barW) / 2;
          let base = 0;
          const filled = series.filter((s) => s.values[i] > 0);
          return (
            <g key={day}>
              {hover === i && (
                <rect
                  x={PAD.left + step * i}
                  y={PAD.top}
                  width={step}
                  height={plotH}
                  fill="#eef3fb"
                />
              )}
              {filled.map((s, k) => {
                const v = s.values[i];
                const y0 = y(base);
                base += v;
                const y1 = y(base);
                const last = k === filled.length - 1;
                const h = Math.max(0, y0 - y1 - (k > 0 ? GAP : 0));
                const r = last ? Math.min(4, barW / 2, h) : 0;
                // Rounded at the top of the stack only; a gap of the surface between segments.
                const d = `M${x} ${y0 - (k > 0 ? GAP : 0)} V${y1 + r} Q${x} ${y1} ${x + r} ${y1} H${
                  x + barW - r
                } Q${x + barW} ${y1} ${x + barW} ${y1 + r} V${y0 - (k > 0 ? GAP : 0)} Z`;
                return <path key={s.id} d={d} fill={s.color} />;
              })}
              {(days.length - 1 - i) % Math.ceil(days.length / 6) === 0 && (
                <text
                  x={PAD.left + step * i + step / 2}
                  y={H - 8}
                  textAnchor="middle"
                  className="fill-muted text-[11px]"
                >
                  {day}
                </text>
              )}
              {/* A wide target for the pointer, wider than the bar. */}
              <rect
                x={PAD.left + step * i}
                y={PAD.top}
                width={step}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
              />
            </g>
          );
        })}
      </svg>

      {hover !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-8 z-10 w-52 rounded-lg border border-line bg-surface p-3 text-sm shadow-lg"
          style={{
            left: `clamp(0px, calc(${((PAD.left + step * (hover + 0.5)) / W) * 100}% - 6.5rem), calc(100% - 13rem))`,
          }}
        >
          <p className="font-bold">{days[hover]}</p>
          <p className="text-muted">{plural(totals[hover], unit)}</p>
          <ul className="mt-1 space-y-0.5">
            {series
              .filter((s) => s.values[hover] > 0)
              .map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-sm"
                    style={{ background: s.color }}
                  />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="font-semibold tabular-nums">{s.values[hover]}</span>
                </li>
              ))}
          </ul>
        </div>
      )}

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="border-b border-line">
              <th className="py-1 pr-3">Day</th>
              {series.map((s) => (
                <th key={s.id} className="py-1 pr-3">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day, i) =>
              totals[i] > 0 ? (
                <tr key={day} className="border-b border-line/60">
                  <td className="py-1 pr-3">{day}</td>
                  {series.map((s) => (
                    <td key={s.id} className="py-1 pr-3">
                      {s.values[i]}
                    </td>
                  ))}
                </tr>
              ) : null,
            )}
          </tbody>
        </table>
      </details>
    </div>
  );
}
