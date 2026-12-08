import { AbsoluteFill, Easing, Img, interpolate, random, spring, useCurrentFrame } from "remotion";

export const FPS = 30;
export const FRAMES = 60;
/** The square of the scene. The icon is the middle of it, so that sparks can fly around it. */
export const SIZE = 300;
/** How big the icon is in the scene: the scene is this many times the icon on the book. */
export const SCALE = SIZE / 132;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SPARKS = 10;

type Props = { d: string; color: string; picture: string | null };

/**
 * A book's icon comes alive, and then rings and sparks in its color go out from it. It starts and
 * ends exactly like the still icon on the cover.
 */
export function IconPop({ d, color, picture }: Props) {
  const frame = useCurrentFrame();
  const ripple = interpolate(frame, [8, 36], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const burst = interpolate(frame, [9, 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  /** Nothing around the icon on the first frames. */
  const on = interpolate(frame, [8, 10], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%">
        <g transform={`translate(${SIZE / 2} ${SIZE / 2})`}>
          <circle
            r={66 + ripple * 76}
            fill="none"
            stroke={color}
            strokeWidth={10 * (1 - ripple)}
            opacity={on * 0.9 * (1 - ripple)}
          />
          {Array.from({ length: SPARKS }, (_, i) => {
            const angle = ((i + random(`a${i}`) * 0.6) / SPARKS) * Math.PI * 2;
            const far = 70 + burst * (50 + random(`d${i}`) * 26);
            const size = on * (i % 2 ? 9 : 6) * (1 - burst);
            return (
              <circle
                key={i}
                cx={Math.cos(angle) * far}
                cy={Math.sin(angle) * far}
                r={Math.max(size, 0)}
                fill={i % 3 === 0 ? "#e0bb63" : color}
              />
            );
          })}
          {!picture && <Roundel d={d} color={color} frame={frame} />}
        </g>
      </svg>
      {picture && <Jump picture={picture} frame={frame} />}
    </AbsoluteFill>
  );
}

/**
 * The 3D picture crouches, jumps with a turn, lands with a squash and settles. It is drawn over
 * the still picture, which is hidden meanwhile.
 */
function Jump({ picture, frame }: { picture: string; frame: number }) {
  // Up and down: a crouch, a jump of a third of its height, and the landing.
  const lift =
    frame < 16
      ? interpolate(frame, [4, 16], [0, -0.32], { ...clamp, easing: Easing.out(Easing.quad) })
      : interpolate(frame, [16, 27], [-0.32, 0], { ...clamp, easing: Easing.in(Easing.quad) });
  const crouch = interpolate(frame, [0, 4, 7], [0, 1, 0], clamp);
  const land = spring({ frame: frame - 27, fps: FPS, config: { damping: 6, stiffness: 260 } });
  const squash = 0.16 * crouch + (frame >= 27 ? 0.2 * (1 - land) : 0);
  const turn = interpolate(frame, [6, 27], [0, 360], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const grow = 1 + 0.12 * Math.sin(interpolate(frame, [6, 27], [0, Math.PI], clamp));
  const box = (132 / SIZE) * 100;

  return (
    <div
      style={{
        position: "absolute",
        left: `${(100 - box) / 2}%`,
        top: `${(100 - box) / 2}%`,
        width: `${box}%`,
        height: `${box}%`,
        transformOrigin: "50% 100%",
        transform: `translateY(${lift * 100}%) scale(${grow * (1 + squash)}, ${grow * (1 - squash)}) rotateY(${turn}deg)`,
      }}
    >
      <Img
        src={picture}
        style={{
          width: "100%",
          height: "100%",
          filter: "drop-shadow(0 3px 3px rgb(0 0 0 / 0.35))",
        }}
      />
    </div>
  );
}

/** For a subject with no picture: the drawing is wiped away and drawn again while the roundel pops. */
function Roundel({ d, color, frame }: { d: string; color: string; frame: number }) {
  const pop = spring({ frame: frame - 6, fps: FPS, config: { damping: 7, stiffness: 170 } });
  // Never smaller than the still roundel, so that the one under it never shows.
  const grow = 1 + 0.18 * Math.sin(Math.min(pop, 1) * Math.PI) + 0.05 * Math.max(pop - 1, 0);
  const draw =
    frame < 7
      ? interpolate(frame, [0, 7], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) })
      : interpolate(frame, [7, 32], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const tilt = interpolate(frame, [7, 16, 24, 32, 40], [0, -14, 8, -3, 0], clamp);
  return (
    <g transform={`scale(${grow})`}>
      <circle r={64} fill="#f7f1e3" stroke={color} strokeWidth={4} />
      <g transform={`rotate(${tilt}) translate(-36 -36) scale(3)`}>
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={draw}
          opacity={draw > 0.98 ? 0 : 1}
        />
      </g>
    </g>
  );
}
