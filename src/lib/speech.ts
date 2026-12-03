// NOVI's ears and voice, using what is built into the browser. To move to a professional voice
// service, replace this file and keep the same functions.

// TypeScript doesn't include types for speech recognition.
type Recognition = {
  lang: string;
  interimResults: boolean;
  onstart: () => void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
};

function recognitionClass() {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const canListen = () => recognitionClass() !== undefined;

export type Heard = { text: string; problem: "blocked" | "no-microphone" | "offline" | null };

type ListenOptions = {
  /** Stops listening and throws away what was said. */
  signal: AbortSignal;
  /** The microphone is on. Until then, the browser may be asking for permission. */
  onStart: () => void;
  /** Everything heard so far. */
  onWords: (text: string) => void;
};

/** Listens until the person pauses. Call `finish` to stop sooner and keep what was said. */
export function listen({ signal, onStart, onWords }: ListenOptions) {
  const Recognition = recognitionClass()!;
  const mic = new Recognition();
  mic.lang = navigator.language.startsWith("en") ? navigator.language : "en-US";
  mic.interimResults = true;

  const heard = new Promise<Heard>((resolve) => {
    const result: Heard = { text: "", problem: null };
    const abort = () => {
      mic.abort();
      resolve({ text: "", problem: null });
    };
    mic.onstart = onStart;
    mic.onresult = (event) => {
      result.text = Array.from(event.results, (r) => r[0].transcript).join("").trim();
      onWords(result.text);
    };
    mic.onerror = ({ error }) => {
      if (error === "not-allowed" || error === "service-not-allowed") result.problem = "blocked";
      if (error === "audio-capture") result.problem = "no-microphone";
      if (error === "network") result.problem = "offline";
    };
    mic.onend = () => {
      signal.removeEventListener("abort", abort);
      resolve(result);
    };
    signal.addEventListener("abort", abort, { once: true });
    mic.start();
  });
  return { heard, finish: () => mic.stop() };
}

/** Speaks sentences one after another, so a reply can start before all of it has arrived. */
export function createSpeaker(signal: AbortSignal, onStart: () => void) {
  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  let queue = Promise.resolve();
  let blocked = false;
  signal.addEventListener("abort", () => synth?.cancel(), { once: true });

  async function speak(text: string) {
    if (!synth || signal.aborted || blocked) return;
    const voice = await findVoice(synth);
    if (signal.aborted) return;
    const words = new SpeechSynthesisUtterance(text.replaceAll("NOVI", "Novi"));
    words.lang = voice?.lang ?? "en-US";
    if (voice) words.voice = voice;
    await new Promise<void>((resolve) => {
      // Some browsers forget to say when they have finished.
      const giveUp = setTimeout(resolve, 5000 + text.length * 150);
      const finish = () => {
        clearTimeout(giveUp);
        resolve();
      };
      words.onstart = onStart;
      words.onend = finish;
      words.onerror = (event) => {
        blocked ||= event.error === "not-allowed";
        finish();
      };
      signal.addEventListener("abort", finish, { once: true });
      synth.speak(words);
    });
  }

  return {
    say(text: string) {
      queue = queue.then(() => speak(text));
    },
    /** Resolves after the last sentence. "blocked" means the browser wants a click before any sound. */
    async finished() {
      await queue;
      return blocked ? "blocked" : "spoken";
    },
  };
}

/** The most natural English voice on this device. */
async function findVoice(synth: SpeechSynthesis) {
  if (synth.getVoices().length === 0) {
    // The list loads in the background the first time.
    await new Promise((resolve) => {
      synth.addEventListener("voiceschanged", resolve, { once: true });
      setTimeout(resolve, 1000);
    });
  }
  const english = synth.getVoices().filter((v) => v.lang.startsWith("en"));
  const liked = [/natural|premium|enhanced/i, /^Google US English/, /^Samantha/, /^Google/];
  for (const pattern of liked) {
    const voice = english.find((v) => pattern.test(v.name));
    if (voice) return voice;
  }
  return english.find((v) => v.default) ?? english[0];
}

/** Takes the complete sentences off the front of a text that is still arriving. */
export function takeSentences(text: string) {
  const last = [...text.matchAll(/[.!?]["”’)]*\s/g)].at(-1);
  const cut = last ? last.index + last[0].length : 0;
  return { sentences: text.slice(0, cut), rest: text.slice(cut) };
}
