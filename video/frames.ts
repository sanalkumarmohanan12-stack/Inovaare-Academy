import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

/** How much one picture may differ from the one before, on average, from 0 to 255. */
export const MAX_JUMP = 8;

/** Everything here moves gently, so a picture that is very different from the one before is garbled. */
export async function checkFrames(video: string) {
  // Remotion's own ffmpeg. On Linux its folder ends in "-gnu" (for example compositor-linux-x64-gnu on Azure).
  const base = path.join(import.meta.dirname, `node_modules/@remotion/compositor-${process.platform}-${process.arch}`);
  const tools = [base, `${base}-gnu`].find((folder) => existsSync(path.join(folder, "ffmpeg"))) ?? base;
  const frames = mkdtempSync(path.join(tmpdir(), "frames-"));
  const run = spawnSync(
    path.join(tools, "ffmpeg"),
    ["-v", "error", "-i", video, "-vf", "scale=240:135", "-c:v", "png", path.join(frames, "%05d.png")],
    { cwd: tools, env: { ...process.env, DYLD_LIBRARY_PATH: tools, LD_LIBRARY_PATH: tools }, encoding: "utf8" },
  );
  if (run.status !== 0) throw new Error(`Can't check ${video}: ${run.stderr}`);
  let before: Buffer | null = null;
  let worst = 0;
  for (const file of readdirSync(frames).sort()) {
    const now = await sharp(path.join(frames, file)).greyscale().raw().toBuffer();
    if (before) worst = Math.max(worst, now.reduce((sum, v, i) => sum + Math.abs(v - before![i]), 0) / now.length);
    before = now;
  }
  rmSync(frames, { recursive: true });
  return worst;
}
