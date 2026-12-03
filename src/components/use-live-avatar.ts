"use client";

import type { LiveAvatarSession } from "@heygen/liveavatar-web-sdk";
import { useCallback, useEffect, useRef, useState } from "react";

export type LiveStatus = "idle" | "connecting" | "live";
export type Message = { id: number; from: "learner" | "instructor"; text: string };

/** Runs one LiveAvatar session at a time and plays it in the returned video element. */
export function useLiveAvatar(lessonId: string) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<LiveAvatarSession | null>(null);
  // Goes up on every start and stop, so a slow start can tell that it was cancelled.
  const attemptRef = useRef(0);
  const messageId = useRef(0);

  const [status, setStatus] = useState<LiveStatus>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  const addMessage = useCallback((from: Message["from"], text: string) => {
    const id = ++messageId.current;
    setMessages((all) => [...all, { id, from, text }]);
  }, []);

  const reset = useCallback(() => {
    attemptRef.current++;
    sessionRef.current = null;
    setStatus("idle");
    setSpeaking(false);
    setMicOn(false);
  }, []);

  const stop = useCallback(() => {
    const session = sessionRef.current;
    reset();
    void session?.stop();
  }, [reset]);

  // Live sessions cost credits, so always end them when the learner leaves the page.
  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  const start = useCallback(async () => {
    const attempt = ++attemptRef.current;
    const cancelled = () => attempt !== attemptRef.current;
    setStatus("connecting");
    setNotice(null);
    setMessages([]);

    try {
      const response = await fetch("/api/avatar/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lessonId }),
      });
      const body = await response.json().catch(() => ({}));
      if (cancelled()) return;
      if (!response.ok) {
        reset();
        setNotice(body.error ?? "The instructor couldn't join. Please try again.");
        return;
      }

      // Loaded on demand: the SDK is large and only runs in the browser.
      const sdk = await import("@heygen/liveavatar-web-sdk");
      if (cancelled()) return;
      const session = new sdk.LiveAvatarSession(body.token, {
        autoKeepAlive: true,
        voiceChat: { defaultMuted: true },
      });

      session.on(sdk.SessionEvent.SESSION_STREAM_READY, () => {
        if (!cancelled() && videoRef.current) session.attach(videoRef.current);
      });
      session.on(sdk.SessionEvent.SESSION_DISCONNECTED, (reason) => {
        if (cancelled()) return;
        reset();
        setNotice(
          reason === sdk.SessionDisconnectReason.SESSION_START_FAILED
            ? "The instructor couldn't join. Please try again."
            : "The live session ended. Start again to carry on from any section.",
        );
      });
      session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_STARTED, () => {
        if (!cancelled()) setSpeaking(true);
      });
      session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_ENDED, () => {
        if (!cancelled()) setSpeaking(false);
      });
      session.on(sdk.AgentEventsEnum.USER_TRANSCRIPTION, ({ text }) => {
        if (!cancelled()) addMessage("learner", text);
      });
      session.on(sdk.AgentEventsEnum.AVATAR_TRANSCRIPTION, ({ text }) => {
        if (!cancelled()) addMessage("instructor", text);
      });

      await session.start();
      if (cancelled()) {
        void session.stop();
        return;
      }
      sessionRef.current = session;
      setStatus("live");
    } catch (error) {
      console.error(error);
      if (cancelled()) return;
      reset();
      setNotice("The instructor couldn't join. Please try again.");
    }
  }, [lessonId, reset, addMessage]);

  /** Speaks the text word for word. */
  const speak = useCallback((text: string) => {
    sessionRef.current?.interrupt();
    sessionRef.current?.repeat(text);
  }, []);

  /** Sends a typed question for the instructor to answer. */
  const ask = useCallback(
    (question: string) => {
      const session = sessionRef.current;
      if (!session) return;
      session.interrupt();
      session.message(question);
      addMessage("learner", question);
    },
    [addMessage],
  );

  const interrupt = useCallback(() => sessionRef.current?.interrupt(), []);

  const toggleMic = useCallback(async () => {
    const voice = sessionRef.current?.voiceChat;
    if (!voice) return;
    setNotice(null);
    try {
      if (voice.state === "INACTIVE") {
        // The microphone was blocked or missing when the session began. Ask again.
        await voice.start({ defaultMuted: false });
      } else if (voice.isMuted) {
        await voice.unmute();
      } else {
        await voice.mute();
      }
      setMicOn(!voice.isMuted);
    } catch {
      setNotice(
        "We can't use your microphone. Allow it in your browser's site settings, or type your question.",
      );
    }
  }, []);

  return {
    videoRef,
    status,
    notice,
    speaking,
    micOn,
    messages,
    start,
    stop,
    speak,
    ask,
    interrupt,
    toggleMic,
  };
}
