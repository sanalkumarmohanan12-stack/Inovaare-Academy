"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { PRODUCT_NAME } from "@/lib/brand";
import { MAX_QUESTION } from "@/lib/novi-protocol";
import { whenTalking } from "@/lib/one-voice";
import { HearingMark } from "./hearing-mark";
import styles from "./novi.module.css";
import { useNovi } from "./use-novi";
import { cueTwins, tellTwins } from "../twins/twins-events";

/**
 * Ally and Apex, the twin guides in the corner of the page. People talk or type to them; Ally answers
 * aloud, and Apex reacts beside Ally.
 */
export function Novi({
  name,
  topics,
  vocabulary,
  naturalVoice,
  product,
}: {
  name: string;
  topics: string[];
  vocabulary: string[];
  /** Whether the server can speak for the twins. */
  naturalVoice: boolean;
  /** In a product's training, the twins only help with that product. */
  product?: { slug: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  const [met, setMet] = useState(false);
  const panelId = useId();
  const robot = useRef<HTMLButtonElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const novi = useNovi({
    greeting: product
      ? `Hi ${name}, welcome back. I'm Ally, and this is my twin, Apex. Ask us anything about ${product.name}.`
      : `Hi ${name}, welcome to ${PRODUCT_NAME}. I'm Ally, and this is my twin, Apex. What do you want to learn?`,
    vocabulary,
    naturalVoice,
    product: product?.slug,
    hello: `Hi ${name}, how may I help you?`,
    onSpeakFirst: () => {
      setMet(true);
      setOpen(true);
      cueTwins("hello");
    },
  });
  const { messages, phase, words } = novi;

  // The twins in the top logo listen, think and talk along with the conversation.
  useEffect(() => tellTwins(phase), [phase]);
  useEffect(() => () => tellTwins("idle"), []);

  useEffect(() => {
    if (messages.length || words) log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, words]);

  // Don't cover the lesson while it plays.
  useEffect(() => whenTalking("lesson", () => setOpen(false)), []);

  function close() {
    novi.settle();
    setOpen(false);
    robot.current?.focus();
  }

  function tapRobot() {
    if (open) return close();
    setMet(true);
    setOpen(true);
    // The twins in the top logo wave hello.
    cueTwins("hello");
    void novi.talk();
    // Wait for the panel to appear.
    requestAnimationFrame(() => mic.current?.focus());
  }

  const status = {
    idle: "Tap the microphone to talk",
    waiting: 'Say "Hey Ally", or tap the microphone',
    asking: "If your browser asks, allow the microphone",
    listening: "Listening…",
    thinking: "Thinking…",
    speaking: "Speaking. Tap the microphone to interrupt",
  }[phase];

  return (
    <aside
      aria-label="Ally and Apex, your learning guides"
      data-novi
      className="pointer-events-none fixed right-3 bottom-3 z-20 flex flex-col items-end gap-3 *:pointer-events-auto sm:right-6 sm:bottom-5"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
    >
      {open && (
        <div
          id={panelId}
          className={`${styles.panel} flex max-h-[min(26rem,calc(100dvh-9.5rem))] w-[min(19rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface text-sm shadow-2xl shadow-stage/25`}
        >
          <div className="flex items-center bg-night py-0.5 pr-1 pl-3.5 text-white">
            <h2 className="flex-1 text-base font-bold">Ally &amp; Apex</h2>
            <button
              type="button"
              aria-pressed={novi.muted}
              aria-label="Mute the twins' voice"
              title={novi.muted ? "Turn voice on" : "Turn voice off"}
              onClick={novi.toggleMuted}
              className={HEADER_BUTTON}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
                <path
                  d={
                    novi.muted
                      ? "m16 9.5 5 5m0-5-5 5"
                      : "M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"
                  }
                />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Close Ally and Apex"
              onClick={close}
              className={HEADER_BUTTON}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <div
            ref={log}
            role="log"
            aria-label="Conversation with Ally and Apex"
            tabIndex={0}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3.5 focus-visible:-outline-offset-2"
          >
            <p>
              Hi {name}, I&apos;m Ally, and this is my twin, Apex. I help you get it right; Apex
              helps you prove it.{" "}
              <strong>
                {product ? `Ask us anything about ${product.name}.` : "What do you want to learn?"}
              </strong>
            </p>
            {topics.length > 0 && (
              <ul aria-label="Suggested topics" className="space-y-1.5">
                {topics.map((topic) => (
                  <li key={topic}>
                    <button
                      type="button"
                      onClick={() => void novi.type(topic)}
                      className="min-h-9 cursor-pointer rounded-2xl border border-brand/40 px-3 py-1.5 text-left font-semibold text-accent transition-colors hover:bg-brand-soft"
                    >
                      {topic}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {messages.map((message, i) =>
              message.role === "user" ? (
                <p key={i} className={YOU}>
                  <span className="sr-only">You: </span>
                  {message.text}
                </p>
              ) : (
                <div key={i}>
                  <p className="wrap-break-word">
                    <span className="sr-only">Ally: </span>
                    {message.text}
                  </p>
                  {message.links && (
                    <ul className="mt-2 space-y-2">
                      {message.links.map((link) => (
                        <li key={link.title + link.detail}>
                          <Link
                            href={link.href}
                            className="block rounded-lg border border-line px-3 py-2 transition-colors hover:border-brand"
                          >
                            <span className="block font-semibold text-accent">{link.title}</span>
                            <span className="block text-xs text-muted">{link.detail}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ),
            )}
            {words && (
              <p aria-hidden="true" className={`${YOU} opacity-70`}>
                {words}
              </p>
            )}
          </div>

          <div className="border-t border-line p-3 pt-2">
            <p role="status" className={novi.notice ? "text-danger" : "font-semibold"}>
              {novi.notice ?? status}
            </p>
            <form
              className="mt-2 flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const text = input.current?.value.trim();
                event.currentTarget.reset();
                if (text) void novi.type(text);
              }}
            >
              <button
                ref={mic}
                type="button"
                aria-label={phase === "listening" ? "Finish talking" : "Talk to Ally and Apex"}
                onClick={() => void novi.talk()}
                className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white transition-colors ${
                  phase === "listening"
                    ? `${styles.live} bg-danger-strong`
                    : "bg-brand hover:bg-brand-strong"
                }`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON}>
                  <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                  <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
                </svg>
              </button>
              <input
                ref={input}
                // Phones keep 16px text, because iPhones zoom in on fields with smaller text.
                className="field min-h-10 min-w-0 flex-1 text-base sm:text-sm"
                aria-label="Type your question"
                placeholder="Or type here"
                maxLength={MAX_QUESTION}
                autoComplete="off"
                enterKeyHint="send"
                // Don't let the microphone pick up someone who has chosen to type.
                onInput={() => {
                  if (phase === "asking" || phase === "listening") novi.settle();
                }}
              />
              <button className="btn min-h-10 px-3">Ask</button>
            </form>
            <label className="mt-1.5 flex min-h-7 cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={novi.handsFree}
                onChange={novi.toggleHandsFree}
              />
              Listen for &ldquo;Hey Ally&rdquo;
            </label>
            <p className="text-xs text-muted">
              {novi.handsFree && "Your microphone stays on while this page is open. "}
              Your browser&apos;s provider may process what it hears. Don&apos;t share members&apos;
              personal details.
            </p>
          </div>
        </div>
      )}

      <button
        ref={robot}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={tapRobot}
        className="flex cursor-pointer items-start gap-2 rounded-2xl"
      >
        {!met && !product && (
          <span
            className={`${styles.bubble} mt-1 hidden max-w-32 rounded-2xl xl:block rounded-br-sm border border-line bg-surface px-3 py-2 text-left text-sm shadow-lg shadow-stage/15`}
          >
            {phase === "waiting" ? (
              <>Hi {name}! Say &ldquo;Hey Ally&rdquo;.</>
            ) : (
              <>Hi {name}! Tap us to talk.</>
            )}
          </span>
        )}
        <span className="relative w-[clamp(3.5rem,10vmin,4.75rem)] text-center">
          <HearingMark phase={phase} />
          <span className="sr-only">
            {product ? "Ask Ally and Apex" : "Talk to Ally and Apex"}
            {phase === "waiting" && " (microphone on)"}
          </span>
          {phase === "waiting" && (
            <span
              title="The microphone is on"
              className="absolute top-1 right-1 size-3 rounded-full bg-[#ff6b73] ring-2 ring-white"
            />
          )}
        </span>
      </button>
    </aside>
  );
}

const HEADER_BUTTON =
  "grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-white/15 focus-visible:-outline-offset-4 focus-visible:outline-white";
const ICON =
  "size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]";
const YOU =
  "ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3 py-1.5 wrap-break-word text-white";
