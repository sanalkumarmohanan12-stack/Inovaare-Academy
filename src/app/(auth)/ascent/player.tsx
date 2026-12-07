"use client";

import { Player, type PlayerRef } from "@remotion/player";
import { useEffect, useRef, useState } from "react";
import { AscentScene, FPS, FRAMES, HEIGHT, STILL, WIDTH } from "./scene";
import styles from "../ascent.module.css";

/** When the tagline's first word grows strong (tagline.module.css), so the climb keeps time with it. */
const TAGLINE_START = 1700;

/** The climb, played by Remotion in the page. It pauses with the tagline, and holds still for people who turn motion off. */
export default function AscentPlayer({ paused }: { paused: boolean }) {
  const player = useRef<PlayerRef>(null);
  const [still, setStill] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Starts with the tagline: its animations count from when the page opened.
  useEffect(() => {
    const now = Number(document.timeline.currentTime ?? 0);
    const wait = setTimeout(() => setStarted(true), Math.max(0, TAGLINE_START - now));
    return () => clearTimeout(wait);
  }, []);

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    if (still) {
      p.pause();
      p.seekTo(STILL);
    } else if (paused) p.pause();
    else p.play();
  }, [paused, still, started]);

  return (
    <div
      aria-hidden="true"
      className={styles.scene}
      style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
    >
      {started && (
        <Player
          ref={player}
          autoPlay={!paused && !still}
          initialFrame={still ? STILL : 0}
          component={AscentScene}
          durationInFrames={FRAMES}
          fps={FPS}
          compositionWidth={WIDTH}
          compositionHeight={HEIGHT}
          loop
          controls={false}
          clickToPlay={false}
          doubleClickToFullscreen={false}
          spaceKeyToPlayOrPause={false}
          acknowledgeRemotionLicense
          numberOfSharedAudioTags={0}
          // Muted, or the browser holds it back until someone clicks. It has no sound anyway.
          initiallyMuted
          style={{ width: "100%", aspectRatio: `${WIDTH} / ${HEIGHT}` }}
        />
      )}
    </div>
  );
}
