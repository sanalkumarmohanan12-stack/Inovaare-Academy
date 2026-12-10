// Downloads the 3D pictures of the Elevate look from Microsoft's Fluent Emoji (MIT licence, see LICENSE.md) and
// writes elevate/pictures.ts, which the videos import. Add a line to LIST and run: npx tsx pictures/fetch.ts
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

const HERE = import.meta.dirname;
const REPO = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main";

/** Our name, the folder in Fluent Emoji, and for people a skin tone. People are never the yellow emoji colour. */
const LIST: [string, string, string?][] = [
  // Members and the people around them.
  ["member", "Woman", "Medium"],
  ["member2", "Man", "Medium-Dark"],
  ["member3", "Person", "Medium-Light"],
  ["older", "Old woman", "Medium-Light"],
  ["olderMan", "Old man", "Medium"],
  ["child", "Child", "Medium"],
  ["girl", "Girl", "Medium-Dark"],
  ["baby", "Baby", "Medium-Light"],
  ["pregnant", "Pregnant woman", "Medium-Dark"],
  ["wheelchair", "Man in manual wheelchair", "Medium"],
  ["doctor", "Woman health worker", "Medium-Dark"],
  ["doctor2", "Man health worker", "Medium-Light"],
  ["worker", "Woman office worker", "Medium"],
  ["worker2", "Man office worker", "Medium-Dark"],
  ["judge", "Man judge", "Medium"],
  ["detective", "Detective", "Medium-Light"],
  ["teacher", "Woman teacher", "Medium"],
  ["people", "Busts in silhouette"],
  ["person", "Bust in silhouette"],
  ["handshake", "Handshake"],
  // Places.
  ["hospital", "Hospital"],
  ["office", "Office building"],
  ["government", "Classical building"],
  ["bank", "Bank"],
  ["house", "House"],
  ["houses", "Houses"],
  ["factory", "Factory"],
  ["store", "Department store"],
  ["school", "School"],
  ["globe", "Globe showing americas"],
  ["map", "World map"],
  // Care.
  ["pill", "Pill"],
  ["syringe", "Syringe"],
  ["stethoscope", "Stethoscope"],
  ["ambulance", "Ambulance"],
  ["bandage", "Adhesive bandage"],
  ["heart", "Anatomical heart"],
  ["redHeart", "Red heart"],
  ["thermometer", "Thermometer"],
  ["microscope", "Microscope"],
  ["testTube", "Test tube"],
  ["blood", "Drop of blood"],
  ["tooth", "Tooth"],
  ["brain", "Brain"],
  ["dna", "Dna"],
  ["crutch", "Crutch"],
  ["xray", "X-ray"],
  // Money.
  ["moneyBag", "Money bag"],
  ["banknote", "Dollar banknote"],
  ["coin", "Coin"],
  ["card", "Credit card"],
  ["receipt", "Receipt"],
  ["moneyWings", "Money with wings"],
  ["chartUp", "Chart increasing"],
  ["chartDown", "Chart decreasing"],
  ["barChart", "Bar chart"],
  // Papers.
  ["clipboard", "Clipboard"],
  ["page", "Page facing up"],
  ["memo", "Memo"],
  ["folder", "File folder"],
  ["scroll", "Scroll"],
  ["idCard", "Identification card"],
  ["calendar", "Spiral calendar"],
  ["envelope", "Envelope"],
  ["ledger", "Ledger"],
  ["books", "Books"],
  ["tabs", "Bookmark tabs"],
  ["pen", "Fountain pen"],
  // Ideas.
  ["shield", "Shield"],
  ["link", "Link"],
  ["magnifier", "Magnifying glass tilted left"],
  ["check", "Check mark button"],
  ["cross", "Cross mark"],
  ["warning", "Warning"],
  ["noEntry", "No entry"],
  ["scales", "Balance scale"],
  ["key", "Key"],
  ["lock", "Locked"],
  ["bell", "Bell"],
  ["gear", "Gear"],
  ["puzzle", "Puzzle piece"],
  ["target", "Bullseye"],
  ["bulb", "Light bulb"],
  ["trophy", "Trophy"],
  ["medal", "Sports medal"],
  ["hourglass", "Hourglass not done"],
  ["stopwatch", "Stopwatch"],
  ["compass", "Compass"],
  ["megaphone", "Megaphone"],
  ["speech", "Speech balloon"],
  ["laptop", "Laptop"],
  ["phone", "Mobile phone"],
  ["desktop", "Desktop computer"],
  ["robot", "Robot"],
  ["pin", "Round pushpin"],
  ["package", "Package"],
  ["tools", "Hammer and wrench"],
  ["toolbox", "Toolbox"],
  ["star", "Star"],
  ["rocket", "Rocket"],
  ["eye", "Eye"],
  ["door", "Door"],
  ["bridge", "Bridge at night"],
  ["umbrella", "Umbrella"],
];

const tree: { tree: { path: string }[] } = await (
  await fetch("https://api.github.com/repos/microsoft/fluentui-emoji/git/trees/main?recursive=1")
).json();
const all = tree.tree.map((t) => t.path).filter((p) => /\/3D\/[^/]+\.png$/.test(p));
const lower = (s: string) => s.toLowerCase();

const missing: string[] = [];
for (const [name, folder, tone] of LIST) {
  const file = path.join(HERE, `${name}.png`);
  if (existsSync(file)) continue;
  const inFolder = all.filter((p) => lower(p).startsWith(lower(`assets/${folder}/`)));
  const found = tone
    ? inFolder.find((p) => p.includes(`/${tone}/3D/`))
    : (inFolder.find((p) => lower(p) === lower(`assets/${folder}/3D/${p.split("/").pop()}`)) ?? inFolder.find((p) => p.includes("/Default/3D/")));
  if (!found) {
    missing.push(`${name} (${folder})`);
    continue;
  }
  const res = await fetch(`${REPO}/${found.split("/").map(encodeURIComponent).join("/")}`);
  if (!res.ok) throw new Error(`${found}: ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log("got", name);
}
if (missing.length) {
  console.log("Not found:", missing.join(", "));
  process.exit(1);
}

const names = LIST.map(([name]) => name);
writeFileSync(
  path.join(HERE, "../elevate/pictures.ts"),
  `// Written by pictures/fetch.ts. The 3D pictures of the Elevate look (Microsoft Fluent Emoji, MIT licence).\n` +
    names.map((n) => `import p_${n} from "../pictures/${n}.png";`).join("\n") +
    `\n\nexport const PICTURES = {\n${names.map((n) => `  ${n}: p_${n},`).join("\n")}\n};\n\nexport type PicName = keyof typeof PICTURES;\n`,
);
console.log(`${names.length} pictures, elevate/pictures.ts written`);
