// NOVI's ears and voice, using what is built into the browser. To move to a professional voice
// service, replace this file and keep the same functions.

import { afterName, fixNames } from "./novi-name";

// TypeScript doesn't include types for speech recognition.
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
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

export type Heard = {
  text: string;
  problem: "blocked" | "no-microphone" | "offline" | null;
  /** Someone said "Hey Ally" or "Hey Apex". `text` is what they said after it, if anything. */
  called?: boolean;
};

type ListenOptions = {
  /** Stops listening and throws away what was said. */
  signal: AbortSignal;
  /** The microphone is on. Until then, the browser may be asking for permission. */
  onStart: () => void;
  /** Everything heard so far. */
  onWords: (text: string) => void;
  /** Course and lesson titles. Words that sound like these are more likely to be what was said. */
  vocabulary: string[];
  /** If given, ignores everything until someone says "Hey Ally", then calls this. */
  onCalled?: () => void;
};

/** Send what was said after this much silence. Browsers alone can wait two seconds or more. */
const PAUSE_MS = 1000;
/** After the name alone, reply a little sooner. */
const NAME_PAUSE_MS = 700;
/** Use the words so far if the browser takes longer than this to confirm them. */
const CONFIRM_MS = 700;

/** Listens until the person pauses. Call `finish` to stop sooner and keep what was said. */
export function listen({ signal, onStart, onWords, vocabulary, onCalled }: ListenOptions) {
  const Recognition = recognitionClass()!;
  const mic = new Recognition();
  mic.lang = accent();
  mic.continuous = onCalled !== undefined;
  mic.interimResults = true;
  mic.maxAlternatives = 5;
  const known = new Set(wordsIn(vocabulary.join(" ")));
  let pause: ReturnType<typeof setTimeout> | undefined;
  let finish = () => {};

  const heard = new Promise<Heard>((resolve) => {
    const result: Heard = { text: "", problem: null };
    const done = (heard: Heard) => {
      clearTimeout(pause);
      signal.removeEventListener("abort", abort);
      resolve(heard);
    };
    const abort = () => {
      mic.abort();
      done({ text: "", problem: null });
    };
    finish = () => {
      clearTimeout(pause);
      mic.stop();
      pause = setTimeout(() => {
        mic.abort();
        done(result);
      }, CONFIRM_MS);
    };
    let last: string | null = null;
    /** Where the name was heard, and what followed it in the same breath. */
    let call: { at: number; rest: string } | null = null;
    mic.onstart = onStart;
    mic.onresult = (event) => {
      const parts = Array.from(event.results, (r) => Array.from(r, (a) => a.transcript));
      if (onCalled) {
        for (let i = call?.at ?? 0; i < parts.length; i++) {
          // The browser may hear "Hey" and "Ally" as two pieces, if there was a breath between them.
          const before = i > 0 ? (parts[i - 1][0] ?? "").split(/\s+/).slice(-2).join(" ") : "";
          const rest = [...parts[i], ...(before ? parts[i].map((g) => `${before} ${g}`) : [])]
            .map(afterName)
            .find((text) => text !== null);
          if (rest === undefined) {
            if (call) break; // A later guess lost the name. Keep the earlier one.
            continue;
          }
          if (!call) onCalled();
          call = { at: i, rest };
          result.called = true;
          break;
        }
        if (!call) return;
      }
      const later = parts.slice(call ? call.at + 1 : 0).map((guesses) => likeliest(guesses, known));
      result.text = fixNames([call?.rest ?? "", ...later].join(" ").replace(/\s+/g, " ").trim());
      if (result.text === last || (!result.text && !call)) return;
      last = result.text;
      onWords(result.text);
      clearTimeout(pause);
      pause = setTimeout(finish, result.text ? PAUSE_MS : NAME_PAUSE_MS);
    };
    mic.onerror = ({ error }) => {
      if (error === "not-allowed" || error === "service-not-allowed") result.problem = "blocked";
      if (error === "audio-capture") result.problem = "no-microphone";
      if (error === "network") result.problem = "offline";
    };
    mic.onend = () => done(result);
    signal.addEventListener("abort", abort, { once: true });
    mic.start();
  });
  return { heard, finish: () => finish() };
}

/**
 * Keeps the microphone on until someone says "Hey Ally" or "Hey Apex", and returns what they said after it. Browsers
 * stop listening every minute or so, so this starts again each time. It rests while the tab is hidden.
 */
export async function waitForName(
  options: Omit<ListenOptions, "onCalled"> & { onCalled: () => void },
): Promise<Heard> {
  const { signal } = options;
  let rest = 250;
  while (!signal.aborted) {
    await untilVisible(signal);
    if (signal.aborted) break;
    const hidden = new AbortController();
    const hide = () => document.hidden && hidden.abort();
    document.addEventListener("visibilitychange", hide);
    const started = Date.now();
    const heard = await listen({ ...options, signal: AbortSignal.any([signal, hidden.signal]) })
      .heard;
    document.removeEventListener("visibilitychange", hide);
    if (heard.called || heard.problem === "blocked" || heard.problem === "no-microphone")
      return heard;
    // If listening keeps failing straight away, try less often and then give up.
    const failed = !hidden.signal.aborted && Date.now() - started < 2000;
    rest = failed ? rest * 2 : 250;
    if (rest > 16_000) return { text: "", problem: "offline" };
    await new Promise((resolve) => setTimeout(resolve, rest));
  }
  return { text: "", problem: null };
}

async function untilVisible(signal: AbortSignal) {
  while (document.hidden && !signal.aborted) {
    await new Promise((resolve) => {
      document.addEventListener("visibilitychange", resolve, { once: true });
      signal.addEventListener("abort", resolve, { once: true });
    });
  }
}

/** The English accent to listen for. Many computers say "en-US" wherever they are, so check the time zone. */
function accent() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (/^Asia\/(Kolkata|Calcutta)$/.test(zone)) return "en-IN";
  if (zone === "Europe/London") return "en-GB";
  if (zone.startsWith("Australia/")) return "en-AU";
  return navigator.language.startsWith("en-") ? navigator.language : "en-US";
}

const wordsIn = (text: string) =>
  (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((word) => word.replace(/s$/, ""));

/** The browser's guesses come best first. Prefer one that uses more words from the course titles. */
function likeliest(guesses: string[], known: Set<string>) {
  const score = (text: string) => wordsIn(text).filter((word) => known.has(word)).length;
  return guesses.reduce((best, guess) => (score(guess) > score(best) ? guess : best));
}

/**
 * Spellings that make the voice say our names correctly. Inovaare rhymes with "care". Voices say
 * "Inovare" and "Innovair" with a long "aaa", just like "Inovaare", so this ends in a real word.
 */
const speakable = (text: string) =>
  text.replace(/Inovaare/gi, "Innov air").replace(/\bApex\b/g, "Ay-pex");

/** Speaks sentences one after another, so a reply can start before all of it has arrived. */
export function createSpeaker(signal: AbortSignal, onStart: () => void, rate = 1) {
  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  let queue = Promise.resolve();
  let blocked = false;
  signal.addEventListener("abort", () => synth?.cancel(), { once: true });

  async function speak(text: string) {
    if (!synth || signal.aborted || blocked) return;
    const voice = await findVoice(synth);
    if (signal.aborted) return;
    const words = new SpeechSynthesisUtterance(speakable(text));
    words.lang = voice?.lang ?? "en-US";
    if (voice) words.voice = voice;
    words.rate = rate;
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
      // One sentence at a time, because some Chrome voices stop after about 15 seconds.
      for (const sentence of text.match(/[^.!?]+[.!?]*["”’)]*/g) ?? []) {
        if (/[a-z0-9]/i.test(sentence)) queue = queue.then(() => speak(sentence.trim()));
      }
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
