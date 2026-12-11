import "server-only";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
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

const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
};
const NAME = /^[0-9a-f]{32}\.(webp|png|mp3|mp4)$/;

/** A stored file, or the part of it that a browser asks for. Null if there is no such file. */
export async function openMedia(name: string, range: string | null): Promise<Response | null> {
  const [, extension] = NAME.exec(name) ?? [];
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
  return new Response(readPart(file, start, end), {
    status: headers.has("content-range") ? 206 : 200,
    headers,
  });
}

/**
 * Part of a file, for a Response. Browsers often stop a video or recording before its end (on a
 * skip, or another lesson), so reading stops as soon as they do. Node's own Readable.toWeb goes on
 * pushing into the closed stream, which crashes with "Controller is already closed".
 */
function readPart(file: string, start: number, end: number): ReadableStream<Uint8Array> {
  const reading = createReadStream(file, { start, end });
  return new ReadableStream<Uint8Array>({
    start(controller) {
      reading.on("data", (chunk) => {
        try {
          controller.enqueue(chunk as Buffer);
          // Waits until the browser has taken what it has.
          if ((controller.desiredSize ?? 1) <= 0) reading.pause();
        } catch {
          reading.destroy();
        }
      });
      reading.on("end", () => {
        try {
          controller.close();
        } catch {
          // The browser already stopped.
        }
      });
      reading.on("error", (error) => {
        try {
          controller.error(error);
        } catch {
          // The browser already stopped.
        }
      });
    },
    pull() {
      reading.resume();
    },
    cancel() {
      reading.destroy();
    },
  });
}

/** A stored file, for copying it into a training's folder. Null on a host that keeps files in Vercel Blob. */
export async function readMedia(name: string) {
  if (usesBlob() || !NAME.test(name)) return null;
  return readFile(path.join(/* turbopackIgnore: true */ FOLDER, name)).catch(() => null);
}

/** A stored file, wherever it is kept. Null if there is no such file. */
export async function mediaBytes(name: string) {
  if (!NAME.test(name)) return null;
  if (usesBlob()) {
    const found = await get(name, { access: "private" });
    return found?.stream ? Buffer.from(await new Response(found.stream).arrayBuffer()) : null;
  }
  return readFile(path.join(/* turbopackIgnore: true */ FOLDER, name)).catch(() => null);
}

/**
 * Keeps a signature as a PNG without its background, so that it can go on a certificate. A photo of a signature on
 * white paper works too: the paper becomes see-through, and the ink keeps its color. Throws if it isn't a picture.
 */
export async function saveSignature(original: Buffer) {
  const { data, info } = await sharp(original, { limitInputPixels: 40_000_000 })
    .rotate()
    .flatten({ background: "#ffffff" })
    .trim({ threshold: 40 })
    .resize({ width: 1200, height: 400, fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
    const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    pixels[o] = data[i];
    pixels[o + 1] = data[i + 1];
    pixels[o + 2] = data[i + 2];
    // Paper is see-through, ink is solid, and the edges of the strokes are in between.
    pixels[o + 3] = Math.round(Math.max(0, Math.min(255, (232 - light) * 2.4)));
  }
  const png = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  return save(png, "png");
}

/** Keeps a profile picture as a small square WebP, cut to its middle. Throws if it isn't a picture. */
export async function saveAvatar(original: Buffer) {
  const data = await sharp(original, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(400, 400, { fit: "cover", position: "attention" })
    .webp({ quality: 82 })
    .toBuffer();
  return save(data, "webp");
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
