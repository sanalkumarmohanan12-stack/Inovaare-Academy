// Colors for the charts of My Learning Dashboard. Each training keeps its color, by its place in the Library, on
// every chart. The order was checked for color blindness (dataviz validator): don't reorder it.

export const SERIES = [
  "#257de0", // blue
  "#f47230", // orange
  "#00b894", // aqua
  "#f2a600", // yellow
  "#ee7fac", // magenta
  "#008a17", // green
  "#6a4ce2", // violet
  "#ec4647", // red
] as const;

/** A training's color. Past eight, colors repeat, and the charts always name each training too. */
export const seriesColor = (place: number) => SERIES[place % SERIES.length];

/** Few to many topics in a day, light to dark blue. Zero is the empty cell. */
export const HEAT = ["#84b9f3", "#338ced", "#1b64be", "#0e3d7e"] as const;
export const heatOf = (count: number) =>
  count <= 0 ? null : HEAT[count === 1 ? 0 : count <= 3 ? 1 : count <= 6 ? 2 : 3];
export const HEAT_STEPS = ["1", "2–3", "4–6", "7+"] as const;
