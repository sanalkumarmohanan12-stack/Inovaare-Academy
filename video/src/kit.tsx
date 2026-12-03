import * as icons from "lucide-react";
import { createContext, useContext } from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { spokenAt, type Item, type Tone, type VideoProps } from "./scene";

// Light on navy, like the player around it. The player has the PAGE colour too (player.module.css).
export const INK = "#f3f7ff";
export const MUTED = "#b6c8e8";
export const LINE = "#3d5d9c";
export const PAGE = "#0e2350";
export const CARD = "#1a3570";
export const TRACK = "#2b4783";

/** Lines and icons, the background of a panel, words on that panel, and the background of white words. */
export const TONES: Record<Tone, { main: string; soft: string; deep: string; fill: string }> = {
  navy: { main: "#82b4ff", soft: "#1e3f80", deep: "#d3e3ff", fill: "#2c5fc6" },
  teal: { main: "#3fd0d6", soft: "#124a68", deep: "#a6eff1", fill: "#12797f" },
  amber: { main: "#f7b84a", soft: "#54422a", deep: "#ffdf9f", fill: "#a5640a" },
  red: { main: "#ff8585", soft: "#4f2a4b", deep: "#ffc6c6", fill: "#c8373b" },
  green: { main: "#5fd690", soft: "#174c53", deep: "#b5f1cd", fill: "#22804a" },
  grey: { main: "#90a8cf", soft: "#243f72", deep: "#c8d6ee", fill: "#587099" },
};

export const Video = createContext<VideoProps>(null!);

/** The moment of a cue in milliseconds. Things without one come in together, just after the title. */
export function useCue() {
  const { words } = useContext(Video);
  return (at: string | undefined, order = 0) =>
    at === undefined ? 250 + order * 110 : Math.max(0, (spokenAt(words, at) ?? 0) - 120);
}

export function useTime() {
  return (useCurrentFrame() / useVideoConfig().fps) * 1000;
}

/** Goes from 0 to 1 from a moment on. */
export function useRise() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (from: number, length = 18) =>
    spring({
      frame: frame - (from / 1000) * fps,
      fps,
      config: { damping: 18, stiffness: 120, mass: 0.7 },
      durationInFrames: length,
    });
}

export const ease = (time: number, from: number, length: number) =>
  interpolate(time, [from, from + length], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

export function appear(progress: number, distance = 34): React.CSSProperties {
  return {
    opacity: Math.min(1, progress * 1.4),
    transform: `translateY(${(1 - progress) * distance}px)`,
  };
}

/** The thing that was mentioned last gets a glow for a moment. */
export function glow(time: number, from: number, color: string) {
  const strength = ease(time, from, 250) * (1 - ease(time, from + 1500, 900));
  return `0 0 0 ${strength * 7}px ${color}4d, 0 10px 30px rgb(4 11 34 / ${0.22 + strength * 0.1})`;
}

export function Icon({ name, size, color }: { name: string; size: number; color: string }) {
  const Shape = (icons as unknown as Record<string, icons.LucideIcon>)[name];
  if (!Shape) throw new Error(`There is no icon "${name}"`);
  return <Shape size={size} color={color} strokeWidth={1.9} style={{ flex: "none" }} />;
}

export function Disc({ icon, tone, size = 84 }: { icon: string; tone: Tone; size?: number }) {
  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        flex: "none",
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: TONES[tone].soft,
      }}
    >
      <Icon name={icon} size={size * 0.54} color={TONES[tone].main} />
    </div>
  );
}

/** A row with an icon, for the side of a scene. */
export function Row({ item, order = 0, size = 39 }: { item: Item; order?: number; size?: number }) {
  const cue = useCue()(item.at, order);
  const progress = useRise()(cue);
  const time = useTime();
  const tone = item.tone ?? "teal";
  return (
    <div
      style={{
        ...appear(progress),
        display: "flex",
        alignItems: "center",
        gap: 24,
        padding: "18px 26px",
        border: `2px solid ${LINE}`,
        borderLeft: `8px solid ${TONES[tone].main}`,
        borderRadius: 18,
        background: CARD,
        boxShadow: glow(time, cue, TONES[tone].main),
      }}
    >
      {item.icon && <Icon name={item.icon} size={size * 1.35} color={TONES[tone].main} />}
      <div>
        <div style={{ fontSize: size, fontWeight: 650, lineHeight: 1.2 }}>{item.title}</div>
        {item.text && (
          <div style={{ marginTop: 4, color: MUTED, fontSize: size * 0.82, lineHeight: 1.25 }}>{item.text}</div>
        )}
      </div>
    </div>
  );
}
