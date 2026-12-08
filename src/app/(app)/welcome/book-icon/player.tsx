"use client";

import { Player } from "@remotion/player";
import { FPS, FRAMES, IconPop, SIZE } from "./scene";

/** Plays a roundel's scene once, and then holds its last frame, which looks like the still roundel. */
export default function IconPlayer(props: { d: string; color: string; picture: string | null }) {
  return (
    <Player
      component={IconPop}
      inputProps={props}
      durationInFrames={FRAMES}
      fps={FPS}
      compositionWidth={SIZE}
      compositionHeight={SIZE}
      autoPlay
      loop={false}
      // Holds the last frame, which looks like the still roundel, instead of going back to the start.
      moveToBeginningWhenEnded={false}
      controls={false}
      // Muted, or the browser's autoplay rule would keep it on the first frame.
      initiallyMuted
      numberOfSharedAudioTags={0}
      acknowledgeRemotionLicense
      style={{ width: "100%", height: "100%" }}
    />
  );
}
