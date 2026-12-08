import { useEffect, useRef, useState } from "react";

const KEY = "lesson-music";
const FADE_MS = 1200;
const TICK_MS = 50;

/**
 * Soft music under a lesson. It goes on between the steps, and fades in and out. iPhones ignore the
 * volume, so the file is quiet already, and there the music just starts and stops.
 */
export function useMusic(playing: boolean) {
  const [on, setOn] = useState(true);
  const audio = useRef<HTMLAudioElement>(null);
  /** The volume we want. An iPhone always says it's 1. */
  const level = useRef(0);
  const audible = playing && on;

  useEffect(() => {
    const music = audio.current;
    // The server can't know this, so find out here.
    const check = setTimeout(() => {
      try {
        if (localStorage.getItem(KEY) === "false") setOn(false);
      } catch {
        // Storage is blocked, so there is music.
      }
    });
    return () => {
      clearTimeout(check);
      music?.pause();
    };
  }, []);

  useEffect(() => {
    const music = audio.current;
    if (!music) return;
    if (audible) {
      if (music.paused) level.current = 0;
      music.volume = level.current;
      // A lesson without music is fine.
      music.play().catch(() => {});
    }
    const timer = setInterval(() => {
      const wanted = level.current + (audible ? TICK_MS : -TICK_MS) / FADE_MS;
      level.current = music.volume = Math.min(1, Math.max(0, wanted));
      if (wanted > 0 && wanted < 1) return;
      clearInterval(timer);
      if (!audible) music.pause();
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [audible]);

  function toggle() {
    setOn(!on);
    try {
      localStorage.setItem(KEY, String(!on));
    } catch {
      // The choice lasts until the page is closed.
    }
  }

  return {
    on,
    toggle,
    props: { ref: audio, src: "/music/calm.mp3", loop: true, preload: "none" } as const,
  };
}
