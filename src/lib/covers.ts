/**
 * Bright, glossy cover colors for the books in the library, like Ally and Apex: a light, a base and a
 * deep shade for the cover, and a darker one for its side. The ids stay as they were first chosen.
 */
export const COVERS = [
  {
    id: "navy",
    name: "Blue",
    color: "#2453c4",
    light: "#5a86e8",
    deep: "#163a9a",
    side: "#0c2266",
  },
  {
    id: "royal",
    name: "Sky blue",
    color: "#1f6fe0",
    light: "#4fb6f0",
    deep: "#1647b4",
    side: "#0e2a70",
  },
  {
    id: "crimson",
    name: "Red",
    color: "#d6232c",
    light: "#f26a63",
    deep: "#a8141f",
    side: "#6e0d14",
  },
  {
    id: "teal",
    name: "Teal",
    color: "#128f7e",
    light: "#4fcfbb",
    deep: "#0a6d61",
    side: "#054a42",
  },
  {
    id: "indigo",
    name: "Purple",
    color: "#6a3df0",
    light: "#a888f0",
    deep: "#4e25c4",
    side: "#2c127a",
  },
  {
    id: "forest",
    name: "Green",
    color: "#0ea371",
    light: "#4fd8a5",
    deep: "#0a7d57",
    side: "#05543a",
  },
  {
    id: "plum",
    name: "Pink",
    color: "#d81f7f",
    light: "#f06aae",
    deep: "#a8155f",
    side: "#6a0a3b",
  },
  {
    id: "denim",
    name: "Denim",
    color: "#2f5cc4",
    light: "#7096e0",
    deep: "#22459a",
    side: "#142c66",
  },
  {
    id: "copper",
    name: "Orange",
    color: "#e0570b",
    light: "#f59a5a",
    deep: "#b04306",
    side: "#702a00",
  },
  {
    id: "charcoal",
    name: "Slate",
    color: "#46566f",
    light: "#8494ad",
    deep: "#313e54",
    side: "#1c2536",
  },
] as const;

export type CoverId = (typeof COVERS)[number]["id"];
export const COVER_IDS = COVERS.map((c) => c.id) as [CoverId, ...CoverId[]];

/** The color of a book: the one chosen on the admin page, or one that its place on the shelf gives it. */
export function coverOf(chosen: string | null | undefined, place: number) {
  return COVERS.find((c) => c.id === chosen) ?? COVERS[place % COVERS.length];
}
export const coverColor = (chosen: string | null | undefined, place: number) =>
  coverOf(chosen, place).color;
