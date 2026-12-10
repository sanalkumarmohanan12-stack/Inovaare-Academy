import * as icons from "lucide-react";
import { createContext, useContext } from "react";
import { Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PICTURES, type PicName } from "./pictures";
import { spokenAt } from "../src/scene";
import type { Chip, Tone, VideoProps } from "./scene";
import { HEIGHT, WIDTH } from "./scene";

/** The lesson player's stage colour. The edges of every picture end in it, so the video melts into the stage. */
export const STAGE = "#0e2350";
export const INK = "#f4f8ff";
export const MUTED = "#a9bde3";
export const FAINT = "rgba(255,255,255,0.12)";

export const TONES: Record<Tone, { main: string; deep: string; glow: string }> = {
  blue: { main: "#6fa9ff", deep: "#2f62d6", glow: "111,169,255" },
  teal: { main: "#43d8d0", deep: "#0f8a87", glow: "67,216,208" },
  amber: { main: "#ffbb4f", deep: "#b86e0b", glow: "255,187,79" },
  violet: { main: "#ac93ff", deep: "#5b3fc4", glow: "172,147,255" },
  green: { main: "#62e49e", deep: "#1c8a4f", glow: "98,228,158" },
  rose: { main: "#ff7d8e", deep: "#c23a4f", glow: "255,125,142" },
  slate: { main: "#a8bbe0", deep: "#4a6290", glow: "168,187,224" },
};

export const Video = createContext<VideoProps>(null!);

export function useTime() {
  return (useCurrentFrame() / useVideoConfig().fps) * 1000;
}

/** The moment of a cue in milliseconds. Things without one come in one after another, just after the title. */
export function useCue() {
  const { words } = useContext(Video);
  return (at: string | undefined, order = 0) =>
    at === undefined ? 700 + order * 140 : Math.max(0, (spokenAt(words, at) ?? 0) - 150);
}

/** Goes from 0 to 1 from a moment on, with a little bounce. */
export function useRise() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (from: number, stiff = 110) =>
    spring({ frame: frame - (from / 1000) * fps, fps, config: { damping: 16, stiffness: stiff, mass: 0.8 } });
}

export const ease = (time: number, from: number, length: number) =>
  interpolate(time, [from, from + length], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

/** Fades in and moves into place. */
export function enter(p: number, dx = 0, dy = 40, scale = 0.94): React.CSSProperties {
  return {
    opacity: Math.min(1, p * 1.5),
    transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px) scale(${scale + (1 - scale) * p})`,
  };
}

/** A soft light around what was mentioned last, for a moment. */
export function lit(time: number, from: number, tone: Tone) {
  const s = ease(time, from, 300) * (1 - ease(time, from + 1700, 900));
  const g = TONES[tone].glow;
  return `0 0 0 ${2 + s * 4}px rgba(${g},${0.25 + s * 0.45}), 0 0 ${30 + s * 50}px rgba(${g},${0.12 + s * 0.3}), 0 24px 60px rgba(2,8,30,0.45)`;
}

export function Icon({ name, size, color }: { name: string; size: number; color: string }) {
  const Shape = (icons as unknown as Record<string, icons.LucideIcon>)[name];
  if (!Shape) throw new Error(`There is no icon "${name}"`);
  return <Shape size={size} color={color} strokeWidth={1.8} style={{ flex: "none" }} />;
}

/**
 * A 3D picture (Microsoft Fluent Emoji) that floats gently, with a soft shadow under it. `size` is its width; the
 * pictures are 256 wide, so they stay sharp up to about 300.
 */
export function Pic({ name, size, still = false, glow }: { name: PicName; size: number; still?: boolean; glow?: Tone }) {
  const time = useTime();
  const seed = hash(name.length * 7 + name.charCodeAt(0));
  const bob = still ? 0 : Math.sin(time / 900 + seed * 6) * size * 0.035;
  const tilt = still ? 0 : Math.sin(time / 1300 + seed * 4) * 2;
  return (
    <div style={{ position: "relative", flex: "none", width: size, height: size }}>
      {glow && (
        <div
          style={{
            position: "absolute",
            inset: -size * 0.12,
            borderRadius: "50%",
            background: `radial-gradient(circle, rgba(${TONES[glow].glow},0.42), rgba(${TONES[glow].glow},0) 68%)`,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: "16%",
          right: "16%",
          bottom: -size * 0.04,
          height: size * 0.09,
          borderRadius: "50%",
          background: "rgba(2,8,30,0.5)",
          filter: `blur(${size * 0.04}px)`,
          transform: `scaleX(${1 - bob / (size * 0.2)})`,
        }}
      />
      <Img
        src={PICTURES[name]}
        style={{
          position: "absolute",
          inset: 0,
          width: size,
          height: size,
          transform: `translateY(${bob - size * 0.02}px) rotate(${tilt}deg)`,
          filter: "drop-shadow(0 10px 18px rgba(2,8,30,0.45))",
        }}
      />
    </div>
  );
}

/** A glowing round badge with an icon, or, given `pic`, a 3D picture in the same space. */
export function Orb({ icon, pic, tone = "teal", size = 72, spin = 0 }: { icon?: string; pic?: PicName; tone?: Tone; size?: number; spin?: number }) {
  const t = TONES[tone];
  if (pic)
    return (
      <div style={{ position: "relative", flex: "none", width: size, height: size }}>
        <div style={{ position: "absolute", left: -size * 0.15, top: -size * 0.15 }}>
          <Pic name={pic} size={size * 1.3} glow={tone} />
        </div>
      </div>
    );
  return (
    <div style={{ position: "relative", flex: "none", width: size, height: size }}>
      {/* A dashed ring whose dashes travel round. Turning the element instead would make its box stick out. */}
      <svg width={size * 1.24} height={size * 1.24} style={{ position: "absolute", left: -size * 0.12, top: -size * 0.12, overflow: "visible" }}>
        <circle
          cx={size * 0.62}
          cy={size * 0.62}
          r={size * 0.61}
          fill="none"
          stroke={`rgba(${t.glow},0.45)`}
          strokeWidth={2}
          strokeDasharray="5 6"
          strokeDashoffset={-spin * 0.4}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          borderRadius: "50%",
          background: `radial-gradient(circle at 32% 28%, ${t.main}, ${t.deep} 72%)`,
          boxShadow: `0 0 ${size * 0.5}px rgba(${t.glow},0.45), inset 0 2px 6px rgba(255,255,255,0.35)`,
        }}
      >
        <Icon name={icon ?? "Circle"} size={size * 0.5} color="white" />
      </div>
    </div>
  );
}

/** Frosted glass, with a line of colour along the top. */
export function glass(tone: Tone = "teal"): React.CSSProperties {
  const t = TONES[tone];
  return {
    borderRadius: 26,
    // Opaque, so that lines behind a card never show through its words.
    background: `linear-gradient(180deg, rgba(${t.glow},0.16), rgba(${t.glow},0) 45%), linear-gradient(160deg, #2a4a92, #18336f 70%)`,
    border: "1.5px solid rgba(255,255,255,0.15)",
    borderTop: `3px solid ${t.main}`,
  };
}

/** A card that comes in when its cue is said. */
export function Card({
  item,
  order = 0,
  width,
  size = 34,
  orb = 70,
  from = [0, 40],
  vertical = false,
  style,
}: {
  item: Chip;
  order?: number;
  width?: number;
  size?: number;
  orb?: number;
  from?: [number, number];
  vertical?: boolean;
  style?: React.CSSProperties;
}) {
  const cue = useCue()(item.at, order);
  const p = useRise()(cue);
  const time = useTime();
  const tone = item.tone ?? "teal";
  return (
    <div
      data-fit="card"
      style={{
        position: "relative",
        ...glass(tone),
        ...enter(p, from[0], from[1]),
        boxShadow: lit(time, cue, tone),
        width,
        display: "flex",
        flexDirection: vertical ? "column" : "row",
        alignItems: vertical ? "flex-start" : "center",
        gap: vertical ? 18 : 24,
        padding: vertical ? "28px 30px" : "22px 28px",
        ...style,
      }}
    >
      {(item.icon || item.pic) && <Orb icon={item.icon} pic={item.pic} tone={tone} size={orb} spin={time * 0.02} />}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.12 }}>{item.title}</div>
        {item.text && (
          <div style={{ marginTop: 6, color: MUTED, fontSize: size * 0.74, lineHeight: 1.28 }}>{item.text}</div>
        )}
      </div>
    </div>
  );
}

/** Counts up to a number from the moment it is said. */
export function Count({ value, decimals = 0, prefix = "", suffix = "", from }: { value: number; decimals?: number; prefix?: string; suffix?: string; from: number }) {
  const time = useTime();
  const shown = value * ease(time, from, 1400);
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {prefix}
      {shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/** A deterministic number from 0 to 1 for an index, for particles. */
export const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * The moving background: drifting light, a grid floor that slides towards us and floating sparks. Every edge ends in
 * the stage colour, so in full screen, where the video has room above and below, no edge shows.
 */
export function Atmosphere() {
  const time = useTime();
  const t = time / 1000;
  const blob = (x: number, y: number, r: number, rgb: string, a: number): React.CSSProperties => ({
    position: "absolute",
    left: x - r,
    top: y - r,
    width: r * 2,
    height: r * 2,
    borderRadius: "50%",
    background: `radial-gradient(circle, rgba(${rgb},${a}) 0%, rgba(${rgb},0) 68%)`,
  });
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: STAGE }}>
      <div style={blob(620 + Math.sin(t * 0.21) * 160, 300 + Math.cos(t * 0.17) * 60, 760, "47,98,214", 0.55)} />
      <div style={blob(1900 + Math.cos(t * 0.15) * 180, 640 + Math.sin(t * 0.19) * 70, 820, "15,138,135", 0.42)} />
      <div style={blob(1300 + Math.sin(t * 0.11) * 260, 520, 600, "91,63,196", 0.28)} />
      {/* A field of dots, drifting slowly. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(rgba(150,200,255,0.28) 1.6px, transparent 2.4px)",
          backgroundSize: "44px 44px",
          backgroundPosition: `${(t * 9) % 44}px ${(t * 5) % 44}px`,
          maskImage: "radial-gradient(ellipse 55% 60% at 60% 60%, black, transparent)",
          opacity: 0.7,
        }}
      />
      {Array.from({ length: 46 }, (_, i) => {
        const x = hash(i) * WIDTH;
        const speed = 14 + hash(i + 50) * 26;
        const y = HEIGHT - ((hash(i + 100) * HEIGHT + t * speed) % (HEIGHT + 40));
        const size = 2 + hash(i + 150) * 4;
        const twinkle = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * (1 + hash(i + 200) * 2) + i));
        return (
          <div
            key={i}
            style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: "50%", background: "#bfe9ff", opacity: twinkle * 0.6 }}
          />
        );
      })}
      {/* Every edge ends in the stage colour. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 62% 70% at 50% 52%, rgba(14,35,80,0) 55%, ${STAGE} 100%), linear-gradient(to bottom, ${STAGE}, rgba(14,35,80,0) 9%, rgba(14,35,80,0) 91%, ${STAGE})`,
        }}
      />
    </div>
  );
}

/** A line that draws itself from one point to another, with sparks running along it once it is there. */
export function Wire({
  x1, y1, x2, y2, from, tone = "teal", dash = false, flow, bend = 0, width = 4,
}: {
  x1: number; y1: number; x2: number; y2: number; from: number; tone?: Tone; dash?: boolean; flow?: "in" | "out"; bend?: number; width?: number;
}) {
  const time = useTime();
  const p = ease(time, from, 700);
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
  const my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  const length = Math.hypot(x2 - x1, y2 - y1) * (1 + Math.abs(bend) * 0.6);
  const color = TONES[tone].main;
  const at = (s: number) => {
    const u = 1 - s;
    return [u * u * x1 + 2 * u * s * mx + s * s * x2, u * u * y1 + 2 * u * s * my + s * s * y2];
  };
  return (
    <g>
      <path d={d} fill="none" stroke={`rgba(${TONES[tone].glow},0.18)`} strokeWidth={width * 4} strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - p)} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dash ? (p < 1 ? `${length * p} ${length}` : "14 14") : length}
        strokeDashoffset={dash ? 0 : length * (1 - p)}
        opacity={0.9}
      />
      {flow && p >= 1 &&
        [0, 1, 2].map((k) => {
          let s = (((time - from - 700) / 1800 + k / 3) % 1 + 1) % 1;
          if (flow === "in") s = 1 - s;
          const [x, y] = at(s);
          return <circle key={k} cx={x} cy={y} r={width * 2.2} fill="white" opacity={0.9 * Math.sin(Math.PI * s)} style={{ filter: `drop-shadow(0 0 8px ${color})` }} />;
        })}
    </g>
  );
}

/** Fills the whole picture with an SVG of the same size. */
export function Layer({ children }: { children: React.ReactNode }) {
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      {children}
    </svg>
  );
}

export const at = (left: number, top: number, extra?: React.CSSProperties): React.CSSProperties => ({ position: "absolute", left, top, ...extra });
