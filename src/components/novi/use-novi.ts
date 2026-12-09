import { useParams, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createNaturalSpeaker, unlockSound } from "@/lib/natural-voice";
import { takeGreeting } from "@/lib/novi-greeting";
import {
  MAX_QUESTION,
  MAX_TURN_LENGTH,
  MAX_TURNS,
  type NoviEvent,
  type NoviLink,
  type Turn,
} from "@/lib/novi-protocol";
import { startsTalking, whenTalking } from "@/lib/one-voice";
import {
  canListen,
  createSpeaker,
  listen,
  takeSentences,
  waitForName,
  type Heard,
} from "@/lib/speech";

export type Message = Turn & { links?: NoviLink[] };
/** "waiting" means the microphone is on, but NOVI ignores everything except its name. */
export type Phase = "idle" | "waiting" | "asking" | "listening" | "thinking" | "speaking";

const MUTED_KEY = "novi-muted";
const HANDS_FREE_KEY = "novi-hands-free";
const FAILED = "Sorry, I couldn't answer that. Please ask me again.";
const PROBLEMS: Record<NonNullable<Heard["problem"]>, string> = {
  blocked:
    "Your microphone is blocked. Allow it in your browser's site settings, then tap the microphone. You can also type.",
  "no-microphone": "I can't find a microphone. Connect one, or type your question.",
  offline: "This browser couldn't turn your speech into text. Try Chrome, Edge or Safari, or type.",
};
const NO_SOUND = "Your browser is keeping me silent. Click anywhere on the page to turn on my voice.";
const NO_EARS = "This browser can't listen. Use Chrome, Edge or Safari to talk, or type your question.";

/**
 * The conversation with NOVI: greeting, listening, answering aloud, and listening again. When people
 * go quiet, NOVI waits for "Hey NOVI".
 */
export function useNovi({
  greeting,
  hello,
  vocabulary,
  naturalVoice,
  product,
  onSpeakFirst,
}: {
  /** Said once after sign-in. */
  greeting: string;
  /** The reply to "Hey NOVI". */
  hello: string;
  vocabulary: string[];
  /** Speak with NOVI's own voice, instead of the browser's. */
  naturalVoice: boolean;
  /** The product whose training this is. NOVI then only talks about that product. */
  product?: string;
  /** NOVI is about to speak without being tapped, so show the panel. */
  onSpeakFirst: () => void;
}) {
  const router = useRouter();
  const { lesson } = useParams<{ lesson?: string }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [words, setWords] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const mutedNow = useRef(false);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeNow = useRef(false);
  const lateGreeting = useRef<AbortController | null>(null);
  const history = useRef<Turn[]>([]);
  const finishListening = useRef<(() => void) | null>(null);
  // Only one thing happens at a time. Starting something new stops whatever was going on.
  const current = useRef<AbortController | null>(null);

  function begin() {
    current.current?.abort();
    lateGreeting.current?.abort();
    current.current = new AbortController();
    setNotice(null);
    setWords("");
    return current.current.signal;
  }

  function stop() {
    current.current?.abort();
    lateGreeting.current?.abort();
    setPhase("idle");
    setWords("");
  }

  /** Stops the conversation and goes back to waiting for "Hey NOVI". */
  function settle() {
    void rest(begin());
  }

  const newSpeaker = naturalVoice ? createNaturalSpeaker : createSpeaker;

  /** Says one line. Returns false if the browser refused to play it. */
  async function speak(text: string, signal: AbortSignal) {
    if (mutedNow.current) return true;
    const speaker = newSpeaker(signal, () => !signal.aborted && setPhase("speaking"));
    speaker.say(text);
    return (await speaker.finished()) === "spoken";
  }

  /** Browsers stay silent until the first click on a page. */
  function explainSilence() {
    setNotice(NO_SOUND);
    addEventListener("click", () => setNotice((n) => (n === NO_SOUND ? null : n)), { once: true });
  }

  async function greet() {
    const signal = begin();
    const heard = await speak(greeting, signal);
    if (signal.aborted) return;
    if (!heard) {
      // Greet on the first click instead, unless they talk to NOVI before that.
      const late = new AbortController();
      lateGreeting.current = late;
      addEventListener("click", () => void greet(), { once: true, signal: late.signal });
    } else if (!mutedNow.current) {
      if (!(await converse(signal))) return;
    }
    await rest(signal);
  }

  /** Waits for "Hey NOVI", talks, and waits again. */
  async function rest(signal: AbortSignal) {
    while (!signal.aborted) {
      if (!handsFreeNow.current || !canListen()) return setPhase("idle");
      setPhase("waiting");
      const { text, problem, called } = await waitForName({
        signal,
        vocabulary,
        onStart: () => {},
        onCalled: () => {
          if (signal.aborted) return;
          lateGreeting.current?.abort();
          setNotice(null);
          setPhase("listening");
          onSpeakFirst();
        },
        onWords: (text) => !signal.aborted && setWords(text),
      });
      if (signal.aborted) return;
      setWords("");
      if (!called) {
        if (problem) setNotice(PROBLEMS[problem]);
        return setPhase("idle");
      }
      if (text) {
        if (!(await answer(text.slice(0, MAX_QUESTION), signal))) continue;
      } else {
        const turns: Turn[] = [
          { role: "user", text: "Hey Ally" },
          { role: "assistant", text: hello },
        ];
        history.current.push(...turns);
        setMessages((all) => [...all, ...turns]);
        if (!(await speak(hello, signal)) && !signal.aborted) explainSilence();
      }
      if (!(await converse(signal))) return;
    }
  }

  /** Listens and answers in turn, until the person stays quiet. Returns false if it can't go on. */
  async function converse(signal: AbortSignal) {
    while (!signal.aborted) {
      if (!canListen()) {
        setNotice(NO_EARS);
        setPhase("idle");
        return false;
      }
      setPhase("asking");
      const ear = listen({
        signal,
        vocabulary,
        onStart: () => !signal.aborted && setPhase("listening"),
        onWords: (text) => !signal.aborted && setWords(text),
      });
      finishListening.current = ear.finish;
      const { text, problem } = await ear.heard;
      finishListening.current = null;
      if (signal.aborted) return false;
      setWords("");
      if (problem) {
        setNotice(PROBLEMS[problem]);
        setPhase("idle");
        return false;
      }
      if (!text) return true;
      if (!(await answer(text.slice(0, MAX_QUESTION), signal))) return !signal.aborted;
    }
    return false;
  }

  /** Returns false when the conversation is over: a goodbye, a new page or an interruption. */
  async function answer(question: string, signal: AbortSignal) {
    setPhase("thinking");
    history.current.push({ role: "user", text: question });
    setMessages((all) => [...all, { role: "user", text: question }]);

    const reply: Message = { role: "assistant", text: "" };
    const show = () => {
      if (signal.aborted) return;
      const copy = { ...reply };
      setMessages((all) =>
        all.at(-1)?.role === "assistant" ? [...all.slice(0, -1), copy] : [...all, copy],
      );
    };
    const speaker = newSpeaker(signal, () => !signal.aborted && setPhase("speaking"));
    const say = (text: string) => {
      if (text.trim() && !mutedNow.current) speaker.say(text.trim());
    };

    let unsaid = "";
    let destination: string | null = null;
    let goodbye = false;
    try {
      for await (const event of ask(history.current, { product, lesson }, signal)) {
        if (event.type === "failed") throw new Error("NOVI could not answer");
        if (event.type === "end") goodbye = true;
        if (event.type === "open") destination = event.href;
        if (event.type === "links") reply.links = event.links;
        if (event.type === "text") {
          reply.text += event.text;
          const { sentences, rest } = takeSentences(unsaid + event.text);
          say(sentences);
          unsaid = rest;
        }
        show();
      }
      if (!reply.text.trim()) throw new Error("NOVI's answer was empty");
    } catch {
      if (!signal.aborted) {
        reply.text = `${reply.text} ${FAILED}`.trim();
        unsaid = FAILED;
        show();
      }
    } finally {
      // Keep the half that was said before an interruption, so that follow-ups make sense.
      if (reply.text.trim()) {
        history.current.push({
          role: "assistant",
          text: reply.text.trim().slice(0, MAX_TURN_LENGTH),
        });
      }
    }
    if (signal.aborted) return false;
    say(unsaid);
    const result = await speaker.finished();
    if (signal.aborted) return false;
    if (destination) {
      // NOVI stays when another topic of the same product opens. Leaving ends the conversation.
      if (!product || !destination.startsWith(`/products/${product}`)) stop();
      router.push(destination);
      return false;
    }
    if (result === "blocked") explainSilence();
    return !goodbye;
  }

  /** The microphone button. */
  async function talk() {
    if (phase === "asking") return settle();
    if (phase === "listening" && finishListening.current) return finishListening.current();
    const signal = begin();
    if (await converse(signal)) await rest(signal);
  }

  async function type(question: string) {
    const signal = begin();
    await answer(question, signal);
    if (!signal.aborted) await rest(signal);
  }

  function toggleHandsFree() {
    const next = !handsFreeNow.current;
    handsFreeNow.current = next;
    setHandsFree(next);
    save(HANDS_FREE_KEY, next);
    if (phase === "idle" || phase === "waiting") settle();
  }

  function toggleMuted() {
    const next = !mutedNow.current;
    mutedNow.current = next;
    setMuted(next);
    save(MUTED_KEY, next);
    if (next && phase === "speaking") settle();
  }

  const arrive = useEffectEvent(() => {
    mutedNow.current = load(MUTED_KEY) ?? false;
    setMuted(mutedNow.current);
    // Phones beep or stop each time listening restarts, so there it is off unless people turn it on.
    handsFreeNow.current = canListen() && (load(HANDS_FREE_KEY) ?? matchMedia("(hover: hover)").matches);
    setHandsFree(handsFreeNow.current);
    if (takeGreeting()) {
      onSpeakFirst();
      void greet();
    } else {
      settle();
    }
  });

  // In a product's training there is also a lesson that talks.
  const busy = phase !== "idle" && phase !== "waiting";
  useEffect(() => {
    if (busy) startsTalking("novi");
  }, [busy]);
  const makeWay = useEffectEvent(() => {
    if (busy) settle();
  });
  useEffect(() => whenTalking("lesson", () => makeWay()), []);

  useEffect(() => {
    if (!naturalVoice) return;
    addEventListener("pointerdown", unlockSound, { once: true });
    return () => removeEventListener("pointerdown", unlockSound);
  }, [naturalVoice]);

  useEffect(() => {
    const timer = setTimeout(() => arrive(), 500);
    const silence = () => {
      current.current?.abort();
      lateGreeting.current?.abort();
    };
    addEventListener("pagehide", silence);
    return () => {
      // Next.js keeps pages in memory after people leave them, so stop talking and listening here.
      clearTimeout(timer);
      removeEventListener("pagehide", silence);
      silence();
      setPhase("idle");
      setWords("");
    };
  }, []);

  return {
    messages,
    phase,
    words,
    notice,
    muted,
    handsFree,
    talk,
    type,
    settle,
    toggleMuted,
    toggleHandsFree,
  };
}

function load(key: string) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? null : value === "true";
  } catch {
    return null; // Storage is blocked, so use the default.
  }
}

function save(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // The choice lasts until the page is closed.
  }
}

/** Sends the conversation and yields the answer as it arrives. */
async function* ask(
  history: Turn[],
  place: { product?: string; lesson?: string },
  signal: AbortSignal,
): AsyncGenerator<NoviEvent> {
  const response = await fetch("/api/novi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...place,
      turns: history.slice(-MAX_TURNS),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    signal,
  });
  if (response.status === 401) {
    location.replace("/sign-in");
    return;
  }
  if (!response.ok || !response.body) {
    const { error } = (await response.json()) as { error: string };
    yield { type: "text", text: error };
    return;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) yield JSON.parse(line) as NoviEvent;
  }
}
