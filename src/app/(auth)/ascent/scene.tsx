import { AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame } from "remotion";
import { PEAKS } from "@/lib/brand";

/*
 * Learning, told without words, drawn by Remotion frame by frame. Books land one by one and
 * make a staircase. A learner hops up it, and each book gives them a little light. At the top
 * they raise Inovaare's flag, and the summit lights up. It takes one turn of the tagline:
 * Learn while the first books land, Explore halfway up, Master at the flag.
 */
export const FPS = 30;
export const FRAMES = 234; // 7.8 s, the tagline's whole turn
export const WIDTH = 960;
export const HEIGHT = 540;
/** The frame shown still to people who turn motion off: the learner at the top. */
export const STILL = 190;

const GROUND = 470;
const BOOK = { width: 200, height: 44, step: 120, depth: [18, -14] as const };
const BOOKS = [
  { cover: "#15286e", top: "#2c4697", band: "#f5c451" },
  { cover: "#1f5ce2", top: "#5a90ff", band: "#ffffff" },
  { cover: "#dc4141", top: "#f2736d", band: "#ffd9a8" },
  { cover: "#043cb5", top: "#2f6cf0", band: "#f5c451" },
].map((colors, i) => ({
  ...colors,
  x: 150 + BOOK.step * i,
  y: GROUND - BOOK.height * (i + 1),
  lands: 8 + 30 * i,
}));
/** The learner hops onto each book a little after it lands, in this many frames. */
const HOP = 14;
const hopsAt = (i: number) => BOOKS[i].lands + 8;
const START = { x: 90, y: GROUND };
const spotOn = (i: number) => ({ x: BOOKS[i].x + 60, y: BOOKS[i].y });
const SUMMIT = { x: 636, y: BOOKS[3].y };
const POLE = { x: 690, y: BOOKS[3].y, rises: 140 };
const PARTY = 152;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export function AscentScene() {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [0, 6, FRAMES - 22, FRAMES - 4], [0, 1, 1, 0], clamp);
  // The camera starts close on the first steps and settles back to show the whole climb.
  const zoom = interpolate(frame, [0, 120], [1.1, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" height="100%" overflow="visible">
        <defs>
          <radialGradient id="ascent-sun">
            <stop offset="0" stopColor="#fff7dc" />
            <stop offset="0.35" stopColor="#ffd77a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffd77a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ascent-spark">
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.5" stopColor="#ffd77a" stopOpacity="0.8" />
            <stop offset="1" stopColor="#ffd77a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ascent-far" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#5a90ff" stopOpacity="0.14" />
            <stop offset="1" stopColor="#5a90ff" stopOpacity="0" />
          </linearGradient>
          <filter id="ascent-shadow" x="-20%" y="-40%" width="140%" height="200%">
            <feDropShadow
              dx="0"
              dy="10"
              stdDeviation="9"
              floodColor="#10225e"
              floodOpacity="0.22"
            />
          </filter>
        </defs>

        <g style={{ transform: `scale(${zoom})`, transformOrigin: "40% 80%" }}>
          <Mountains frame={frame} />
          <Sun frame={frame} />
          <ellipse cx="440" cy={GROUND + 6} rx="380" ry="12" fill="#15286e" opacity="0.07" />
          {BOOKS.map((_, i) => (
            <Book key={i} index={i} frame={frame} />
          ))}
          <Flag frame={frame} />
          <Learner frame={frame} />
          <Knowledge frame={frame} />
          <Confetti frame={frame} />
        </g>
      </svg>
    </AbsoluteFill>
  );
}

/** Pale peaks far behind, which drift a little against the camera. */
function Mountains({ frame }: { frame: number }) {
  const drift = interpolate(frame, [0, FRAMES], [0, -30]);
  return (
    <g transform={`translate(${120 + drift} 190) scale(0.62)`} fill="url(#ascent-far)">
      <path d={PEAKS} />
      <path d={PEAKS} transform="translate(560 120) scale(0.7)" />
    </g>
  );
}

/** Light that rises behind the summit as the learner climbs, and blazes at the top. */
function Sun({ frame }: { frame: number }) {
  const rise = interpolate(frame, [20, PARTY], [0.25, 1], clamp);
  const blaze = spring({ frame: frame - PARTY + 4, fps: FPS, config: { damping: 14 } });
  const turn = frame * 0.25;
  return (
    <g transform={`translate(${POLE.x - 20} ${POLE.y - 70})`} opacity={rise}>
      <g opacity={blaze * 0.55} transform={`rotate(${turn}) scale(${0.6 + blaze * 0.5})`}>
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M0 -40 L9 -210 L-9 -210Z"
            fill="#ffd77a"
            opacity={i % 2 ? 0.35 : 0.6}
            transform={`rotate(${i * 30})`}
          />
        ))}
      </g>
      <circle r={110 + blaze * 50} fill="url(#ascent-sun)" />
    </g>
  );
}

/** A book in three faces: the cover on top, the spine at the front and the pages at the side. */
function Book({ index, frame }: { index: number; frame: number }) {
  const { x, y, cover, top, band, lands } = BOOKS[index];
  const fall = spring({
    frame: frame - lands + 10,
    fps: FPS,
    config: { damping: 11, stiffness: 140 },
  });
  const drop = (1 - fall) * -170;
  // A small squash where it lands.
  const squash =
    1 - 0.08 * Math.max(0, Math.sin(interpolate(frame, [lands, lands + 8], [0, Math.PI], clamp)));
  // It glows when the learner stands on it, and stays a little brighter.
  const lit = interpolate(
    frame,
    [hopsAt(index) + HOP, hopsAt(index) + HOP + 6, hopsAt(index) + HOP + 26],
    [0, 1, 0.25],
    clamp,
  );
  const [dx, dy] = BOOK.depth;
  const { width: w, height: h } = BOOK;
  return (
    <g
      opacity={interpolate(fall, [0, 0.15], [0, 1], clamp)}
      transform={`translate(${x + w / 2} ${y + drop + h}) scale(${2 - squash} ${squash}) translate(${-w / 2} ${-h})`}
      filter="url(#ascent-shadow)"
    >
      {/* The cover, with a soft highlight. */}
      <path d={`M0 0H${w}l${dx} ${dy}H${dx}Z`} fill={top} />
      <path d={`M0 0H${w}l${dx} ${dy}H${dx}Z`} fill="#fff" opacity={0.15 + lit * 0.5} />
      {/* The pages at the side. */}
      <path d={`M${w} 0l${dx} ${dy}v${h}l${-dx} ${-dy}Z`} fill="#eef2fc" />
      {[0.3, 0.5, 0.7].map((t) => (
        <path key={t} d={`M${w} ${h * t}l${dx} ${dy}`} stroke="#c3cfee" strokeWidth="1.2" />
      ))}
      {/* The spine. */}
      <rect width={w} height={h} rx="4" fill={cover} />
      <rect x="22" width="9" height={h} fill={band} opacity="0.9" />
      <rect x="37" width="4" height={h} fill={band} opacity="0.6" />
      <rect x={w - 46} y={h / 2 - 4} width="26" height="8" rx="4" fill={band} opacity="0.5" />
      <rect width={w} height="4" rx="2" fill="#fff" opacity="0.18" />
      {/* Dust where it lands. */}
      {Array.from({ length: 6 }, (_, k) => {
        const t = interpolate(frame, [lands, lands + 16], [0, 1], clamp);
        const side = k < 3 ? -1 : 1;
        const spread = (k % 3) + 1;
        return (
          <circle
            key={k}
            cx={(side < 0 ? 0 : w) + side * t * 14 * spread}
            cy={h - t * 8 * spread}
            r={3 + spread}
            fill="#a9b8e0"
            opacity={t > 0 && t < 1 ? (1 - t) * 0.7 : 0}
          />
        );
      })}
    </g>
  );
}

/** Where the learner stands at a frame, how squashed they are, and whether they walk. */
function placeOf(frame: number) {
  let at = START;
  for (let i = 0; i < BOOKS.length; i++) {
    const from = at;
    const to = spotOn(i);
    const start = hopsAt(i);
    if (frame < start - 4) return { ...from, squash: 1, walking: false };
    if (frame < start) {
      // Gets ready: a little crouch.
      return { ...from, squash: interpolate(frame, [start - 4, start], [1, 0.86]), walking: false };
    }
    if (frame < start + HOP) {
      const t = (frame - start) / HOP;
      const eased = Easing.inOut(Easing.quad)(t);
      return {
        x: interpolate(eased, [0, 1], [from.x, to.x]),
        y: interpolate(eased, [0, 1], [from.y, to.y]) - Math.sin(Math.PI * t) * 70,
        squash: 1.08,
        walking: false,
      };
    }
    if (frame < start + HOP + 5) {
      return {
        ...to,
        squash: interpolate(frame, [start + HOP, start + HOP + 2, start + HOP + 5], [0.84, 0.9, 1]),
        walking: false,
      };
    }
    at = to;
  }
  const walkFrom = hopsAt(3) + HOP + 6;
  const walkTo = walkFrom + 18;
  const x = interpolate(frame, [walkFrom, walkTo], [at.x, SUMMIT.x], {
    ...clamp,
    easing: Easing.inOut(Easing.quad),
  });
  // A jump for joy.
  const joy = Math.max(
    0,
    Math.sin(interpolate(frame, [PARTY + 6, PARTY + 18], [0, Math.PI], clamp)),
  );
  return { x, y: SUMMIT.y - joy * 34, squash: 1, walking: frame > walkFrom && frame < walkTo };
}

/** The learner: round and simple, with a red backpack. A halo grows with every book. */
function Learner({ frame }: { frame: number }) {
  const { x, y, squash, walking } = placeOf(frame);
  const swing = walking ? Math.sin(frame * 0.9) * 26 : 0;
  const books = BOOKS.filter((_, i) => frame >= hopsAt(i) + HOP).length;
  const glow = interpolate(books, [0, 4], [0, 1]);
  const cheer = interpolate(frame, [PARTY - 6, PARTY + 2], [0, 1], clamp);
  return (
    <g transform={`translate(${x} ${y}) scale(${2 - squash} ${squash})`}>
      <ellipse cy="2" rx="18" ry="4" fill="#15286e" opacity="0.15" />
      <circle cy="-74" r={24 + glow * 14} fill="url(#ascent-spark)" opacity={glow * 0.9} />
      {/* Legs. */}
      {[-1, 1].map((side) => (
        <path
          key={side}
          d="M0 -30V-2"
          stroke="#15286e"
          strokeWidth="9"
          strokeLinecap="round"
          transform={`translate(${side * 6} 0) rotate(${side * swing} 0 -30)`}
        />
      ))}
      {/* Backpack, body and head. */}
      <rect x="-24" y="-60" width="15" height="26" rx="6" fill="#dc4141" />
      <rect x="-13" y="-64" width="26" height="38" rx="13" fill="#1f5ce2" />
      <rect x="-13" y="-64" width="26" height="12" rx="6" fill="#fff" opacity="0.15" />
      <circle cy="-78" r="13" fill="#15286e" />
      <circle cx="5" cy="-81" r="3.5" fill="#fff" opacity="0.25" />
      {/* The arm swings while walking and goes up at the flag. */}
      <path
        d="M4 -56 L16 -40"
        stroke="#15286e"
        strokeWidth="7"
        strokeLinecap="round"
        transform={`rotate(${-swing * 0.6 - cheer * 125} 4 -56)`}
      />
    </g>
  );
}

/** Specks of light rise from each book into the learner when they land on it. */
function Knowledge({ frame }: { frame: number }) {
  return (
    <g>
      {BOOKS.map((book, i) => {
        const at = hopsAt(i) + HOP;
        const to = spotOn(i);
        return Array.from({ length: 6 }, (_, k) => {
          const t = interpolate(frame, [at + k * 1.5, at + 18 + k * 1.5], [0, 1], clamp);
          if (t === 0 || t === 1) return null;
          const fromX = book.x + 30 + random(`x${i}${k}`) * 150;
          const lift = Easing.out(Easing.quad)(t);
          return (
            <circle
              key={`${i}${k}`}
              cx={interpolate(lift, [0, 1], [fromX, to.x])}
              cy={interpolate(lift, [0, 1], [book.y, to.y - 78]) - Math.sin(Math.PI * t) * 40}
              r={7 * (1 - t * 0.6)}
              fill="url(#ascent-spark)"
            />
          );
        });
      })}
    </g>
  );
}

/** The pole springs up, then the flag unfurls and waves. */
function Flag({ frame }: { frame: number }) {
  const up = spring({ frame: frame - POLE.rises, fps: FPS, config: { damping: 13 } });
  const open = spring({
    frame: frame - POLE.rises - 8,
    fps: FPS,
    config: { damping: 9, stiffness: 120 },
  });
  const top = POLE.y - 150;
  const width = 80 * open;
  // The cloth waves: its edges follow a running wave.
  const wave = (u: number) => Math.sin(frame * 0.3 - u * 4) * 6 * u;
  const points = Array.from({ length: 9 }, (_, k) => k / 8);
  const upper = points.map((u) => `${POLE.x + 4 + u * width},${top + wave(u)}`);
  const lower = points.reverse().map((u) => `${POLE.x + 4 + u * width},${top + 52 + wave(u)}`);
  return (
    <g opacity={up > 0.01 ? 1 : 0}>
      <rect
        x={POLE.x - 3}
        y={POLE.y - 154 * up}
        width="7"
        height={154 * up}
        rx="3.5"
        fill="#3d4f86"
      />
      <circle cx={POLE.x + 0.5} cy={POLE.y - 156 * up} r="6" fill="#f5c451" />
      {open > 0.02 && (
        <g>
          <polygon points={[...upper, ...lower].join(" ")} fill="#ee2c38" />
          <g
            transform={`translate(${POLE.x + 4 + width * 0.22} ${top + 12 + wave(0.4)}) scale(${(open * 44) / 1155})`}
          >
            <path d={PEAKS} fill="#fff" />
          </g>
        </g>
      )}
    </g>
  );
}

/** A burst of confetti at the summit, which falls and tumbles. */
function Confetti({ frame }: { frame: number }) {
  const t = frame - PARTY;
  if (t < 0 || t > 70) return null;
  const colors = ["#dc4141", "#1f5ce2", "#f5c451", "#5a90ff", "#ee2c38", "#15286e"];
  return (
    <g>
      {Array.from({ length: 36 }, (_, k) => {
        const angle = -Math.PI / 2 + (random(`a${k}`) - 0.5) * 2.4;
        const speed = 9 + random(`s${k}`) * 9;
        const x = POLE.x - 20 + Math.cos(angle) * speed * t;
        const y = POLE.y - 120 + Math.sin(angle) * speed * t + 0.32 * t * t;
        const spin = t * (8 + random(`r${k}`) * 14);
        return (
          <rect
            key={k}
            x={-5}
            y={-2.5}
            width="10"
            height="5"
            rx="1.5"
            fill={colors[k % colors.length]}
            opacity={interpolate(t, [0, 4, 50, 70], [0, 1, 1, 0])}
            transform={`translate(${x} ${y}) rotate(${spin}) scale(1 ${Math.cos(t * 0.3 + k)})`}
          />
        );
      })}
    </g>
  );
}
