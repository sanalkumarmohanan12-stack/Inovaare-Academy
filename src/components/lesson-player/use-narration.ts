import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createSpeaker } from "@/lib/speech";
import type { Step } from "./geometry";

type Options = {
  step: Step;
  playing: boolean;
  speed: number;
  muted: boolean;
  onEnd: () => void;
  /** The browser wants a click before it makes any sound. */
  onBlocked: () => void;
};

/**
 * Plays a step's video or recording. If there isn't one, the browser's own voice reads the narration,
 * and if that is off or missing, the step stays for as long as it takes to read. Render one video
 * element with the returned props. It plays recordings too, because Safari only lets an element go on
 * to the next step with sound if it has already played after a click.
 */
export function useNarration({ step, playing, speed, muted, onEnd, onBlocked }: Options) {
  const mediaRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [heard, setHeard] = useState({ id: step.id, part: 0 });
  const recording = [step.video, step.audio].find((src) => src && src !== failed) ?? null;
  const ended = useEffectEvent(onEnd);
  const blocked = useEffectEvent(onBlocked);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    media.defaultPlaybackRate = speed;
    media.playbackRate = speed;
  }, [speed, recording]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !recording || !playing) return;
    media.play().catch((error: DOMException) => {
      if (error.name === "NotAllowedError") blocked();
    });
    return () => media.pause();
  }, [recording, step.id, playing]);

  useEffect(() => {
    if (recording || !playing) return;
    const stop = new AbortController();
    const { id, narration } = step;
    const length = Math.max(3000, (narration.split(/\s+/).length * 400) / speed);
    const started = Date.now();
    const timer = setInterval(() => {
      setHeard({ id, part: Math.min(0.97, (Date.now() - started) / length) });
    }, 250);
    let rest: ReturnType<typeof setTimeout>;

    async function read() {
      if (!muted) {
        const speaker = createSpeaker(stop.signal, () => {}, speed);
        speaker.say(narration);
        await speaker.finished();
        if (stop.signal.aborted) return;
      }
      // If that was far too quick, there was no voice, so leave time to read.
      const passed = Date.now() - started;
      rest = setTimeout(() => ended(), passed < length * 0.3 ? length - passed : 0);
    }
    void read();
    return () => {
      stop.abort();
      clearInterval(timer);
      clearTimeout(rest);
    };
  }, [recording, step, playing, speed, muted]);

  return {
    /** How much of the step has been heard, from 0 to 1. */
    part: heard.id === step.id ? heard.part : 0,
    mediaRef,
    mediaProps: {
      src: recording ?? undefined,
      muted,
      playsInline: true,
      preload: "auto",
      onTimeUpdate: (event: React.SyntheticEvent<HTMLVideoElement>) => {
        const { currentTime, duration } = event.currentTarget;
        if (duration) setHeard({ id: step.id, part: currentTime / duration });
      },
      onEnded: onEnd,
      onError: () => setFailed(recording),
    } as const,
  };
}
