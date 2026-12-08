"use client";

import { useState } from "react";
import { HEAT, HEAT_STEPS, heatOf } from "@/lib/chart-colors";

type Day = { key: string; label: string; count: number; future: boolean };

/** A calendar of the last weeks, one square per day, darker on days with more topics finished. */
export function Calendar({ weeks }: { weeks: Day[][] }) {
  const [hover, setHover] = useState<Day | null>(null);
  return (
    <div>
      <div className="relative overflow-x-auto pb-1">
        <div className="flex w-max gap-1.5">
          <div aria-hidden="true" className="mr-1 grid grid-rows-7 gap-1.5 text-[11px] text-muted">
            {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => (
              <span key={i} className="flex h-5 items-center">
                {d}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0].key} className="grid grid-rows-7 gap-1.5">
              {week.map((day) => {
                const color = heatOf(day.count);
                return (
                  <span
                    key={day.key}
                    tabIndex={day.future ? -1 : 0}
                    aria-label={day.future ? undefined : `${day.label}: ${day.count} topics`}
                    onPointerEnter={() => !day.future && setHover(day)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(day)}
                    onBlur={() => setHover(null)}
                    className={`size-5 rounded-[4px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand ${
                      day.future
                        ? "opacity-0"
                        : color
                          ? ""
                          : "bg-[#e9eef6] ring-1 ring-[#dbe2ee] ring-inset"
                    } ${hover?.key === day.key ? "ring-2 ring-ink" : ""}`}
                    style={color ? { background: color } : undefined}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p role="status" className="min-h-5 font-semibold text-ink">
          {hover ? `${hover.label}: ${hover.count} topic${hover.count === 1 ? "" : "s"}` : ""}
        </p>
        <div className="flex items-center gap-1.5">
          <span>None</span>
          <span
            aria-hidden="true"
            className="size-4 rounded-[3px] bg-[#e9eef6] ring-1 ring-[#dbe2ee] ring-inset"
          />
          {HEAT.map((c, i) => (
            <span key={c} className="flex items-center gap-1">
              <span aria-hidden="true" className="size-4 rounded-[3px]" style={{ background: c }} />
              <span>{HEAT_STEPS[i]}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
