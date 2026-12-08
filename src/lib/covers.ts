/** Deep, matte cover colors for the books in the library, like soft-touch card. */
export const COVERS = [
  { id: "navy", name: "Navy", color: "#15286e" },
  { id: "royal", name: "Royal blue", color: "#1f5ce2" },
  { id: "crimson", name: "Crimson", color: "#b42323" },
  { id: "teal", name: "Teal", color: "#0e6f7a" },
  { id: "indigo", name: "Indigo", color: "#4b3aa8" },
  { id: "forest", name: "Forest green", color: "#1d4d3a" },
  { id: "plum", name: "Plum", color: "#7a2e5c" },
  { id: "denim", name: "Denim", color: "#2b4a8a" },
  { id: "copper", name: "Copper", color: "#a14a12" },
  { id: "charcoal", name: "Charcoal", color: "#334155" },
] as const;

export type CoverId = (typeof COVERS)[number]["id"];
export const COVER_IDS = COVERS.map((c) => c.id) as [CoverId, ...CoverId[]];

/** The color of a book: the one chosen on the admin page, or one that its place on the shelf gives it. */
export function coverOf(chosen: string | null | undefined, place: number) {
  return COVERS.find((c) => c.id === chosen) ?? COVERS[place % COVERS.length];
}
export const coverColor = (chosen: string | null | undefined, place: number) =>
  coverOf(chosen, place).color;
