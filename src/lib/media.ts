import "server-only";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { get, put } from "@vercel/blob";
import sharp from "sharp";

// Screenshots and recordings. They are confidential, so they live outside `public` and only people
// who are signed in can open them, through /api/media/<name>.
//
// They are in a folder, which can be a shared drive such as Azure Files. Vercel has no lasting disk, so there
// they are in a private Vercel Blob store. Vercel sets these variables when the store is connected.
const usesBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

const FOLDER = path.resolve(
  /* turbopackIgnore: true */ process.cwd(),
  process.env.MEDIA_DIR || "storage/media",
);

const TYPES: Record<string, string> = { webp: "image/webp", mp3: "audio/mpeg", mp4: "video/mp4" };

/** A stored file, or the part of it that a browser asks for. Null if there is no such file. */
export async function openMedia(name: string, range: string | null): Promise<Response | null> {
  const [, extension] = /^[0-9a-f]{32}\.(webp|mp3|mp4)$/.exec(name) ?? [];
  if (!extension) return null;
  const headers = new Headers({ "content-type": TYPES[extension], "accept-ranges": "bytes" });

  if (usesBlob()) {
    const found = await get(name, { access: "private", headers: range ? { range } : undefined });
    if (!found?.stream) return null;
    for (const key of ["content-length", "content-range"]) {
      const value = found.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(found.stream, {
      status: headers.has("content-range") ? 206 : 200,
      headers,
    });
  }

  const file = path.join(/* turbopackIgnore: true */ FOLDER, name);
  const size = (await stat(file).catch(() => null))?.size;
  if (!size) return null;

  // Safari only plays audio from servers that can send part of a file.
  const asked = /^bytes=(\d*)-(\d*)$/.exec(range ?? "");
  let start = 0;
  let end = size - 1;
  if (asked && (asked[1] || asked[2])) {
    if (asked[1]) {
      start = Number(asked[1]);
      if (asked[2]) end = Math.min(Number(asked[2]), end);
    } else {
      start = Math.max(0, size - Number(asked[2]));
    }
    if (start > end) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    }
    headers.set("content-range", `bytes ${start}-${end}/${size}`);
  }
  headers.set("content-length", String(end - start + 1));
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, { status: headers.has("content-range") ? 206 : 200, headers });
}

/** A stored file, for copying it into a training's folder. Null on a host that keeps files in Vercel Blob. */
export async function readMedia(name: string) {
  if (usesBlob() || !/^[0-9a-f]{32}\.(webp|mp3|mp4)$/.test(name)) return null;
  return readFile(path.join(/* turbopackIgnore: true */ FOLDER, name)).catch(() => null);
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
  if (original.subarray(4, 8).toString("latin1") !== "ftyp")
    throw new Error("This isn't an MP4 video");
  return save(original, "mp4");
}

/**
 * The name comes from the content. A name therefore always means the same file, so browsers can
 * keep it, and the same picture is stored once however many steps use it.
 */
async function save(data: Buffer, extension: string) {
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${extension}`;
  if (usesBlob()) {
    await put(name, data, {
      access: "private",
      contentType: TYPES[extension],
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return name;
  }
  const file = path.join(/* turbopackIgnore: true */ FOLDER, name);
  await mkdir(FOLDER, { recursive: true });
  // Write and then rename, so nobody can open half a file.
  const part = `${file}.${process.pid}.part`;
  await writeFile(part, data);
  await rename(part, file);
  return name;
}
