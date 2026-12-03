import { useEffect, useEffectEvent, useRef, useState } from "react";
import { takeGreeting } from "@/lib/novi-greeting";
import {
  MAX_QUESTION,
  MAX_TURN_LENGTH,
  MAX_TURNS,
  type NoviEvent,
  type NoviLink,
  type Turn,
} from "@/lib/novi-protocol";
import { canListen, createSpeaker, listen, takeSentences, type Heard } from "@/lib/speech";

export type Message = Turn & { links?: NoviLink[] };
export type Phase = "idle" | "asking" | "listening" | "thinking" | "speaking";

const MUTED_KEY = "novi-muted";
const FAILED = "Sorry, I couldn't answer that. Please ask me again.";
const PROBLEMS: Record<NonNullable<Heard["problem"]>, string> = {
  blocked:
    "Your microphone is blocked. Allow it in your browser's site settings, then tap the microphone. You can also type.",
  "no-microphone": "I can't find a microphone. Connect one, or type your question.",
  offline: "This browser couldn't turn your speech into text. Try Chrome, Edge or Safari, or type.",
};
const NO_EARS = "This browser can't listen. Use Chrome, Edge or Safari to talk, or type your question.";

/** The conversation with NOVI: greeting, listening, answering aloud, and listening again. */
export function useNovi({ greeting, onGreet }: { greeting: string; onGreet: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [words, setWords] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const mutedNow = useRef(false);
  const history = useRef<Turn[]>([]);
  const finishListening = useRef<(() => void) | null>(null);
  // Only one thing happens at a time. Starting something new stops whatever was going on.
  const current = useRef<AbortController | null>(null);

  function begin() {
    current.current?.abort();
    current.current = new AbortController();
    setNotice(null);
    setWords("");
    return current.current.signal;
  }

  function stop() {
    current.current?.abort();
    setPhase("idle");
    setWords("");
  }

  async function greet() {
    const signal = begin();
    let result = "spoken";
    if (!mutedNow.current) {
      const speaker = createSpeaker(signal, () => !signal.aborted && setPhase("speaking"));
      speaker.say(greeting);
      result = await speaker.finished();
    }
    if (signal.aborted) return;
    if (result === "blocked") {
      // Browsers stay silent until the first click on a page. Greet on that click.
      setPhase("idle");
      addEventListener("click", () => void greet(), { once: true, signal });
      return;
    }
    if (mutedNow.current) setPhase("idle");
    else await converse(signal);
  }

  /** Listens and answers in turn, until the person stays quiet. */
  async function converse(signal: AbortSignal) {
    while (!signal.aborted) {
      if (!canListen()) {
        setNotice(NO_EARS);
        break;
      }
      setPhase("asking");
      const ear = listen({
        signal,
        onStart: () => !signal.aborted && setPhase("listening"),
        onWords: (text) => !signal.aborted && setWords(text),
      });
      finishListening.current = ear.finish;
      const { text, problem } = await ear.heard;
      if (signal.aborted) return;
      setWords("");
      if (problem) setNotice(PROBLEMS[problem]);
      if (!text) break;
      await answer(text.slice(0, MAX_QUESTION), signal);
    }
    if (!signal.aborted) setPhase("idle");
  }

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
    const speaker = createSpeaker(signal, () => !signal.aborted && setPhase("speaking"));
    const say = (text: string) => {
      if (text.trim() && !mutedNow.current) speaker.say(text.trim());
    };

    let unsaid = "";
    try {
      for await (const event of ask(history.current, signal)) {
        if (event.type === "failed") throw new Error("NOVI could not answer");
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
    if (signal.aborted) return;
    say(unsaid);
    await speaker.finished();
  }

  /** The microphone button. */
  function talk() {
    if (phase === "asking") stop();
    else if (phase === "listening") finishListening.current?.();
    else void converse(begin());
  }

  async function type(question: string) {
    const signal = begin();
    await answer(question, signal);
    if (!signal.aborted) setPhase("idle");
  }

  function toggleMuted() {
    const next = !mutedNow.current;
    mutedNow.current = next;
    setMuted(next);
    try {
      localStorage.setItem(MUTED_KEY, String(next));
    } catch {
      // The choice lasts until the page is closed.
    }
    if (next && phase === "speaking") stop();
  }

  const arrive = useEffectEvent(() => {
    try {
      mutedNow.current = localStorage.getItem(MUTED_KEY) === "true";
      setMuted(mutedNow.current);
    } catch {
      // Storage is blocked, so the voice stays on.
    }
    if (!takeGreeting()) return;
    onGreet();
    void greet();
  });

  useEffect(() => {
    const timer = setTimeout(() => arrive(), 900);
    const silence = () => current.current?.abort();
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

  return { messages, phase, words, notice, muted, talk, type, stop, toggleMuted };
}

/** Sends the conversation and yields the answer as it arrives. */
async function* ask(history: Turn[], signal: AbortSignal): AsyncGenerator<NoviEvent> {
  const response = await fetch("/api/novi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ turns: history.slice(-MAX_TURNS) }),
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
