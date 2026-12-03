// Copies the screenshots, recordings and videos on this computer to a private Vercel Blob store:
//   BLOB_READ_WRITE_TOKEN=... npm run media:upload
// Files that are already there are skipped, so it can be run again at any time.
import "dotenv/config";
import { list, put } from "@vercel/blob";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const TYPES: Record<string, string> = { ".webp": "image/webp", ".mp3": "audio/mpeg", ".mp4": "video/mp4" };
const AT_ONCE = 8;

async function main() {
  const folder = path.resolve(process.env.MEDIA_DIR || "storage/media");
  const there = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, limit: 1000 });
    page.blobs.forEach((b) => there.add(b.pathname));
    cursor = page.cursor;
  } while (cursor);

  const todo = (await readdir(folder)).filter((name) => TYPES[path.extname(name)] && !there.has(name));
  console.log(`${there.size} files are there, ${todo.length} to upload`);
  let done = 0;
  const upload = async () => {
    for (let name = todo.pop(); name; name = todo.pop()) {
      await put(name, await readFile(path.join(folder, name)), {
        access: "private",
        contentType: TYPES[path.extname(name)],
        addRandomSuffix: false,
      });
      if (++done % 100 === 0) console.log(`${done} uploaded`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, upload));
  console.log(`Finished, ${done} uploaded`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
