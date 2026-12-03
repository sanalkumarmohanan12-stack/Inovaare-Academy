// Prints the spoken lines of a lesson plan as JSON, for scripts/heygen-voice.py.
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Lesson } from "./src/scene";

const { lessons }: { lessons: Lesson[] } = await import(pathToFileURL(path.resolve(process.argv[2], "scenes.ts")).href);
console.log(
  JSON.stringify(lessons.map((l) => ({ slug: l.slug, lines: l.steps.flatMap((s) => s.say.split("|").map((t) => t.trim())) }))),
);
