// NOVI's own voice in the browser. The server makes the sound, in /api/novi/voice.

import { createSpeaker } from "./speech";

/** At most this much at a time, so that NOVI starts soon. The server's limit is a little higher. */
const CHUNK = 400;

let player: HTMLAudioElement | undefined;
const getPlayer = () => (player ??= new Audio());

/** Safari only plays sound that was asked for during a click, unless the player was used in one before. */
export function unlockSound() {
  const audio = getPlayer();
  if (!audio.paused) return;
  audio.src = URL.createObjectURL(silence());
  audio.play().catch(() => {});
}

function silence() {
  const samples = 800;
  const wav = new DataView(new ArrayBuffer(44 + samples));
  const write = (at: number, text: string) =>
    [...text].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  write(0, "RIFF");
  wav.setUint32(4, 36 + samples, true);
  write(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // PCM
  wav.setUint16(22, 1, true); // One channel
  wav.setUint32(24, 8000, true);
  wav.setUint32(28, 8000, true);
  wav.setUint16(32, 1, true);
  wav.setUint16(34, 8, true);
  write(36, "data");
  wav.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) wav.setUint8(44 + i, 128);
  return new Blob([wav.buffer], { type: "audio/wav" });
}

/** Whole sentences together, because they sound more natural than one by one. */
function chunks(text: string) {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g) ?? [];
  const result: string[] = [];
  for (const sentence of sentences.flatMap((s) => s.match(/[^]{1,400}(?:\s|$)|\S{1,400}/g) ?? [])) {
    const last = result.at(-1);
    if (last !== undefined && last.length + sentence.length <= CHUNK) {
      result[result.length - 1] += sentence;
    } else {
      result.push(sentence);
    }
  }
  return result.map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s));
}

/** The same as `createSpeaker`, in NOVI's own voice. Uses the browser's voice if that fails. */
export function createNaturalSpeaker(signal: AbortSignal, onStart: () => void) {
  const browser = createSpeaker(signal, onStart);
  let queue = Promise.resolve();
  let blocked = false;
  let down = false;

  async function load(text: string) {
    const response = await fetch("/api/novi/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
    if (!response.ok) throw new Error(`No voice: ${response.status}`);
    return response.blob();
  }

  async function play(text: string, loading: Promise<Blob | null>) {
    const sound = await loading;
    if (signal.aborted || blocked) return;
    // After one failure, stay with the browser's voice, so that the voice doesn't keep changing.
    if (!sound || down) {
      down = true;
      browser.say(text);
      blocked = (await browser.finished()) === "blocked";
      return;
    }
    const audio = getPlayer();
    const url = URL.createObjectURL(sound);
    await new Promise<void>((resolve) => {
      const stop = () => {
        audio.pause();
        resolve();
      };
      signal.addEventListener("abort", stop, { once: true });
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.src = url;
      audio.play().then(
        () => !signal.aborted && onStart(),
        (error: DOMException) => {
          blocked ||= error.name === "NotAllowedError";
          resolve();
        },
      );
    });
    URL.revokeObjectURL(url);
  }

  return {
    say(text: string) {
      for (const part of chunks(text)) {
        // Ask for it now, so that it is ready when the part before it ends.
        const loading = down ? Promise.resolve(null) : load(part).catch(() => null);
        queue = queue.then(() => play(part, loading));
      }
    },
    async finished() {
      await queue;
      return blocked ? ("blocked" as const) : ("spoken" as const);
    },
  };
}
