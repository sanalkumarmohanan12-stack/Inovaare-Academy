import "server-only";
import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Screenshots and recordings. They are confidential, so they live outside `public` and only people
// who are signed in can open them, through /api/media/<name>.

const FOLDER = path.resolve(
  /* turbopackIgnore: true */ process.cwd(),
  process.env.MEDIA_DIR || "storage/media",
);

const TYPES: Record<string, string> = { webp: "image/webp", mp3: "audio/mpeg", mp4: "video/mp4" };

/** Where a stored file is and what it is, or null if the name isn't one we could have made. */
export function findMedia(name: string) {
  const [, extension] = /^[0-9a-f]{32}\.(webp|mp3|mp4)$/.exec(name) ?? [];
  return extension ? { file: path.join(/* turbopackIgnore: true */ FOLDER, name), type: TYPES[extension] } : null;
}

/** Keeps a screenshot as WebP, which is much smaller and still sharp. Throws if it isn't a picture. */
export async function saveScreenshot(original: Buffer) {
  const { data, info } = await sharp(original, { limitInputPixels: 40_000_000 })
    .rotate()
    .webp({ nearLossless: true, quality: 60 })
    .toBuffer({ resolveWithObject: true });
  return { image: await save(data, "webp"), imageWidth: info.width, imageHeight: info.height };
}

/** Keeps an MP3 recording. Throws if it isn't one. */
export async function saveRecording(original: Buffer) {
  const tagged = original.subarray(0, 3).toString("latin1") === "ID3";
  const framed = original[0] === 0xff && (original[1] & 0xe6) === 0xe2;
  if (!tagged && !framed) throw new Error("This isn't an MP3 recording");
  return save(original, "mp3");
}

/** Keeps a video of the instructor. Throws if it isn't an MP4. */
export async function saveVideo(original: Buffer) {
  if (original.subarray(4, 8).toString("latin1") !== "ftyp") throw new Error("This isn't an MP4 video");
  return save(original, "mp4");
}

/**
 * The name comes from the content. A name therefore always means the same file, so browsers can
 * keep it, and the same picture is stored once however many steps use it.
 */
async function save(data: Buffer, extension: string) {
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${extension}`;
  const file = path.join(/* turbopackIgnore: true */ FOLDER, name);
  await mkdir(FOLDER, { recursive: true });
  // Write and then rename, so nobody can open half a file.
  const part = `${file}.${process.pid}.part`;
  await writeFile(part, data);
  await rename(part, file);
  return name;
}
