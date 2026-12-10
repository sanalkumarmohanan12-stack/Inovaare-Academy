// Builds the scrolling story into ../presentation-media/story.js and story.css, which presentation.html loads.
//   npx tsx presentation/web/build.ts
import { build } from "esbuild";
import path from "node:path";

const HERE = import.meta.dirname;
await build({
  entryPoints: [path.join(HERE, "story.tsx")],
  outfile: path.resolve(HERE, "../../../presentation-media/story.js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  jsx: "automatic",
  loader: { ".woff2": "file", ".woff": "file", ".png": "dataurl" },
  assetNames: "fonts/[name]",
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "info",
});
