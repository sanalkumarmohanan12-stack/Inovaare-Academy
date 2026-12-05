// Draws the small pictures of the admin page: people, places and things. Run `npx tsx pictures.tsx` after a change in
// `cartoon/`. They show nothing confidential, so they are in `public/`.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { PEOPLE, Person, type Who } from "./cartoon/people";
import { SETS, type SetName } from "./cartoon/sets";
import { THINGS, Thing, type ThingName } from "./cartoon/things";

const folder = path.join(import.meta.dirname, "../public/studio");
mkdirSync(folder, { recursive: true });

function draw(name: string, viewBox: string, children: React.ReactNode) {
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} fontFamily="sans-serif">{children}</svg>,
  );
  writeFileSync(path.join(folder, `${name}.svg`), svg);
}

for (const who of Object.keys(PEOPLE) as Who[]) {
  draw(`person-${who}`, "-130 -680 260 260", <Person who={who} x={0} y={0} pose={["rest", "rest", 1]} mood={who === "thief" ? "sly" : "happy"} time={300} eyes={[0, 0]} />);
}
for (const thing of Object.keys(THINGS) as ThingName[]) {
  draw(`thing-${thing}`, "-80 -80 160 160", <Thing name={thing} time={300} />);
}
for (const set of Object.keys(SETS) as SetName[]) {
  const { back, front } = SETS[set] as { back: (t: number) => React.ReactNode; front?: (t: number) => React.ReactNode };
  draw(`place-${set}`, "0 0 1740 850", <>{back(300)}{front?.(300)}</>);
}
