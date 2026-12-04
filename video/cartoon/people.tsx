// The people in the cartoons. They are 660 high, stand on y = 0, and look at us.

type Point = [number, number];
type Hair = "bob" | "long" | "bun" | "short" | "curly" | "bald" | "scarf" | "pony" | "hood";
type Outfit = "blazer" | "scrubs" | "coat" | "hoodie" | "shirt" | "knit";

type Look = {
  skin: string;
  hair: Hair;
  hairColor: string;
  outfit: Outfit;
  top: string;
  inner?: string;
  legs: string;
  shoes?: string;
  beard?: boolean;
  glasses?: boolean;
  badge?: boolean;
  small?: number;
};

export const PEOPLE = {
  /** The presenter. */
  ava: { skin: "#f2b98f", hair: "bob", hairColor: "#5a2f26", outfit: "blazer", top: "#1f5be0", inner: "#ffffff", legs: "#1c2f5e", badge: true },
  maria: { skin: "#e0a276", hair: "long", hairColor: "#2c1b1a", outfit: "knit", top: "#ef7d57", legs: "#3a4a7a" },
  nurse: { skin: "#8f5a3c", hair: "bun", hairColor: "#20151a", outfit: "scrubs", top: "#12a5a0", legs: "#0e8783", badge: true },
  doctor: { skin: "#f0c6a4", hair: "short", hairColor: "#a9b0bd", outfit: "coat", top: "#ffffff", inner: "#4d8fe8", legs: "#33456e", glasses: true, badge: true },
  raj: { skin: "#b97a50", hair: "short", hairColor: "#1b1620", outfit: "shirt", top: "#5ba4f5", legs: "#2c3a62", beard: true, badge: true },
  lena: { skin: "#f7d0b3", hair: "pony", hairColor: "#d9953f", outfit: "hoodie", top: "#8a63d8", legs: "#34406b", badge: true },
  omar: { skin: "#7b4a30", hair: "bald", hairColor: "#1a1216", outfit: "blazer", top: "#3b4668", inner: "#bfe0ff", legs: "#2a3352", beard: true, badge: true },
  amina: { skin: "#c98d62", hair: "scarf", hairColor: "#e8b23e", outfit: "knit", top: "#22806a", legs: "#2d3d5f", badge: true },
  ben: { skin: "#f3c19c", hair: "curly", hairColor: "#b5522c", outfit: "shirt", top: "#f4b740", legs: "#3d4d78", glasses: true, badge: true },
  thief: { skin: "#e9c3a6", hair: "hood", hairColor: "#20263f", outfit: "hoodie", top: "#2b3252", legs: "#1b2138" },
} satisfies Record<string, Look>;
export type Who = keyof typeof PEOPLE;

/** Where the hands are, from the middle of the person: [left hand, right hand]. The right hand is on our right. */
const POSES = {
  rest: [[-98, -210], [98, -210]],
  wave: [[-98, -210], [168, -560]],
  point: [[-98, -210], [232, -420]],
  pointLeft: [[-232, -420], [98, -210]],
  show: [[-98, -210], [214, -380]],
  showLeft: [[-214, -380], [98, -210]],
  open: [[-190, -366], [190, -366]],
  think: [[-20, -318], [34, -484]],
  phone: [[-98, -210], [84, -530]],
  hold: [[-44, -322], [44, -322]],
  read: [[-54, -352], [54, -352]],
  type: [[-64, -290], [64, -290]],
  shock: [[-82, -492], [82, -492]],
  cheer: [[-158, -640], [158, -640]],
  stop: [[-98, -210], [120, -452]],
  hips: [[-84, -246], [84, -246]],
  fold: [[-52, -336], [50, -330]],
  whisper: [[-98, -210], [78, -500]],
} satisfies Record<string, [Point, Point]>;
export type Pose = keyof typeof POSES;
const PALMS: Pose[] = ["wave", "open", "show", "showLeft", "stop", "cheer", "shock"];

export type Mood = "happy" | "calm" | "worried" | "shocked" | "angry" | "sly";

const mix = (a: number, b: number, part: number) => a + (b - a) * part;

/** The elbow of an arm from a shoulder to a hand. Elbows hang down and outwards. `side` is 1 for the right arm. */
function elbow([sx, sy]: Point, [hx, hy]: Point, side: number): { elbow: Point; hand: Point } {
  const [a, b] = [112, 106];
  const far = Math.hypot(hx - sx, hy - sy);
  const reach = Math.min(far, a + b - 2);
  const [ux, uy] = [(hx - sx) / far, (hy - sy) / far];
  const along = (a * a - b * b + reach * reach) / (2 * reach);
  // Between two poses, the elbow may change sides. It does so gradually.
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * Math.tanh((-uy * 1.2 * side + ux) * 6);
  return { elbow: [sx + ux * along - uy * out, sy + uy * along + ux * out], hand: [sx + ux * reach, sy + uy * reach] };
}

const shade = (color: string, by: number) => {
  const n = parseInt(color.slice(1), 16);
  const part = (shift: number) => {
    const v = (n >> shift) & 255;
    return Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by);
  };
  return `rgb(${part(16)} ${part(8)} ${part(0)})`;
};

function BackHair({ hair, color }: { hair: Hair; color: string }) {
  const dark = shade(color, -0.22);
  switch (hair) {
    case "bob":
      return <path d="M-82 0C-98-112 98-112 82 0C90 44 88 82 66 98C44 116-44 116-66 98C-88 82-90 44-82 0Z" fill={dark} />;
    case "long":
      return <path d="M-80 0C-96-112 96-112 80 0C92 60 100 130 78 176C40 190-40 190-78 176C-100 130-92 60-80 0Z" fill={dark} />;
    case "bun":
      return <circle cx="0" cy="-104" r="36" fill={dark} />;
    case "pony":
      return <path d="M40-70C110-90 136-20 112 60C104 92 84 96 80 78C92 30 84-10 56-30Z" fill={dark} />;
    case "scarf":
      return <path d="M-86 6C-100-116 100-116 86 6C92 60 92 104 104 146C50 172-50 172-104 146C-92 104-92 60-86 6Z" fill={dark} />;
    case "hood":
      return <path d="M-100 20C-122-136 122-136 100 20C104 70 92 106 76 122L-76 122C-92 106-104 70-100 20Z" fill={dark} />;
    case "curly":
      return (
        <g fill={dark}>
          {[[-70, -18], [70, -18], [-76, -52], [76, -52], [-52, -84], [52, -84], [0, -98]].map(([x, y]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r="32" />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function FrontHair({ hair, color }: { hair: Hair; color: string }) {
  const shine = shade(color, 0.18);
  switch (hair) {
    case "bob":
      return (
        <>
          <path d="M-72 24C-92-96 4-116 44-90C86-74 80-14 72 24C68-14 54-36 28-54C-2-30-54-30-72 24Z" fill={color} />
          <path d="M-44-62C-30-80-4-88 18-84" fill="none" stroke={shine} strokeWidth="8" strokeLinecap="round" />
        </>
      );
    case "long":
      return (
        <>
          <path d="M-72 30C-92-98 92-98 72 30C70-20 40-50 4-62C-34-52-68-20-72 30Z" fill={color} />
          <path d="M18-80C40-76 56-62 62-44" fill="none" stroke={shine} strokeWidth="8" strokeLinecap="round" />
        </>
      );
    case "bun":
    case "pony":
      return (
        <>
          <path d="M-70 8C-84-98 84-98 70 8C62-34 38-52 0-54C-38-52-62-34-70 8Z" fill={color} />
          <path d="M-44-48C-28-62-10-66 8-64" fill="none" stroke={shine} strokeWidth="8" strokeLinecap="round" />
        </>
      );
    case "short":
      return <path d="M-70 0C-86-76-46-104 6-98C58-100 86-66 70 0C66-22 58-38 46-48C12-36-30-40-50-52C-60-40-66-22-70 0Z" fill={color} />;
    case "curly":
      return (
        <g fill={color}>
          {[[-48, -56], [-16, -68], [18, -70], [50, -56]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="27" />
          ))}
        </g>
      );
    case "scarf":
      return <path d="M-74 10C-92-104 92-104 74 10C72 66 44 98 0 100C-44 98-72 66-74 10ZM-58 4C-56 56-34 78 0 80C34 78 56 56 58 4C54-58-54-58-58 4Z" fill={color} fillRule="evenodd" />;
    case "hood":
      return <path d="M-88 20C-104-118 104-118 88 20C86 66 70 98 58 108C70 60 66-10 50-36C20-62-20-62-50-36C-66-10-70 60-58 108C-70 98-86 66-88 20Z" fill={color} />;
    default:
      return null;
  }
}

type FaceProps = { look: Look; mood: Mood; talk: number; time: number; eyes: Point };

function Face({ look, mood, talk, time, eyes: [ex, ey] }: FaceProps) {
  // Everyone blinks now and then, and not all at once.
  const beat = (time + look.skin.charCodeAt(2) * 137) % 3700;
  const open = beat < 130 ? Math.abs(beat - 65) / 65 : 1;
  const wide = mood === "shocked" ? 1.28 : 1;
  const brow = { happy: [-40, 0], calm: [-36, 0], worried: [-40, -9], shocked: [-50, 0], angry: [-32, 11], sly: [-34, 8] }[mood];
  const dark = shade(look.skin, -0.42);
  const hairy = look.hair === "scarf" || look.hair === "hood" ? "#3a2420" : look.hair === "bald" ? "#1a1216" : shade(look.hairColor, -0.2);
  const lips = { happy: "M-24 36Q0 62 24 36Z", calm: "M-17 40Q0 52 17 40", worried: "M-18 50Q0 34 18 50", shocked: "", angry: "M-18 48Q0 40 18 48", sly: "M-20 42Q6 56 24 34" }[mood];
  return (
    <g>
      {look.beard && (
        <path d="M-64 4C-64 60-36 86 0 86C36 86 64 60 64 4C56 22 44 26 30 24C14 18-14 18-30 24C-44 26-56 22-64 4Z" fill={hairy} />
      )}
      <ellipse cx="-38" cy="26" rx="13" ry="8" fill="#f0605a" opacity={mood === "happy" ? 0.28 : 0.16} />
      <ellipse cx="38" cy="26" rx="13" ry="8" fill="#f0605a" opacity={mood === "happy" ? 0.28 : 0.16} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 27} -4)`}>
          <ellipse rx={13 * wide} ry={15 * wide * Math.max(0.08, open)} fill="white" />
          <ellipse cx={ex * 5} cy={ey * 5} rx="7.5" ry={9.5 * Math.max(0.08, open)} fill="#2a1c22" />
          {open > 0.6 && <circle cx={ex * 5 + 3} cy={ey * 5 - 4} r="2.8" fill="white" />}
          <path
            d={`M${-14} ${brow[0] + 12 + (side === -1 ? 0 : brow[1]) + (mood === "worried" && side === -1 ? 6 : 0)}Q0 ${brow[0] + 4} 14 ${brow[0] + 12 + (side === -1 ? brow[1] : 0) + (mood === "worried" && side === 1 ? 6 : 0)}`}
            fill="none"
            stroke={hairy}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path d="M-3 8Q-9 22 3 23" fill="none" stroke={dark} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      {talk > 0.05 ? (
        <g>
          <path d={`M-20 38Q0 ${34 - talk * 3} 20 38Q${17} ${46 + talk * 20} 0 ${47 + talk * 20}Q-17 ${46 + talk * 20}-20 38Z`} fill="#7a2230" />
          <path d="M-14 38.5Q0 35 14 38.5L12 43Q0 41-12 43Z" fill="white" />
        </g>
      ) : mood === "shocked" ? (
        <ellipse cx="0" cy="48" rx="12" ry="15" fill="#7a2230" />
      ) : mood === "happy" ? (
        <path d={lips} fill="white" stroke="#8c2f36" strokeWidth="4.5" strokeLinejoin="round" />
      ) : (
        <path d={lips} fill="none" stroke="#8c2f36" strokeWidth="5.5" strokeLinecap="round" />
      )}
      {look.glasses && (
        <g fill="rgb(255 255 255 / 0.18)" stroke="#2c3553" strokeWidth="5">
          <rect x="-48" y="-23" width="40" height="38" rx="15" />
          <rect x="8" y="-23" width="40" height="38" rx="15" />
          <path d="M-8-6Q0-11 8-6M-48-8L-64-12M48-8L64-12" fill="none" />
        </g>
      )}
    </g>
  );
}

function Torso({ look }: { look: Look }) {
  const { outfit, top, inner = "#ffffff", skin } = look;
  const body = "M-82-430C-58-456-30-462 0-462C30-462 58-456 82-430C94-390 84-300 74-206L-74-206C-84-300-94-390-82-430Z";
  const dark = shade(top, -0.16);
  return (
    <g>
      <path d={body} fill={top} />
      <path d="M40-456C62-450 74-440 82-430C94-390 84-300 74-206L34-206C50-300 56-390 40-456Z" fill={dark} opacity="0.55" />
      {outfit === "blazer" && (
        <>
          <path d="M-30-462L0-330L30-462C10-452-10-452-30-462Z" fill={inner} />
          <path d="M-34-464L-58-432L-38-408L-2-318L0-206L-8-206L-8-318Z" fill={dark} />
          <path d="M34-464L58-432L38-408L2-318L0-206L8-206L8-318Z" fill={shade(top, 0.12)} />
          <circle cx="0" cy="-286" r="5" fill={shade(top, 0.4)} />
        </>
      )}
      {outfit === "scrubs" && (
        <>
          <path d="M-32-463L0-404L32-463C12-450-12-450-32-463Z" fill={skin} />
          <path d="M-32-463L0-404L32-463" fill="none" stroke={dark} strokeWidth="9" strokeLinejoin="round" />
          <rect x="-58" y="-372" width="42" height="46" rx="6" fill={dark} />
          <path d="M-44-386V-352" stroke="#f7b84a" strokeWidth="6" strokeLinecap="round" />
        </>
      )}
      {outfit === "coat" && (
        <>
          <path d="M-28-462L-20-206L20-206L28-462C10-450-10-450-28-462Z" fill={inner} />
          <path d="M-34-464L-56-424L-22-380L-20-206M34-464L56-424L22-380L20-206" fill="none" stroke="#c4d0e6" strokeWidth="5" />
          <path d="M-40-456C-44-390-24-366-6-356C-2-344 2-344 6-356C24-366 44-390 40-456" fill="none" stroke="#33456e" strokeWidth="8" strokeLinecap="round" />
          <circle cx="0" cy="-334" r="15" fill="#8fa3c8" stroke="#33456e" strokeWidth="5" />
        </>
      )}
      {outfit === "hoodie" && (
        <>
          <path d="M-52-456C-30-410 30-410 52-456C40-470-40-470-52-456Z" fill={dark} />
          <path d="M-16-424V-372M16-424V-376" stroke="white" strokeWidth="6" strokeLinecap="round" />
          <path d="M-46-262H46L56-216H-56Z" fill={dark} />
        </>
      )}
      {outfit === "shirt" && (
        <>
          <path d="M-30-463L0-424L30-463C10-452-10-452-30-463Z" fill={skin} />
          <path d="M-32-466L-46-438L-16-414L0-424L16-414L46-438L32-466L0-424Z" fill={shade(top, 0.35)} />
          <path d="M0-420V-208" stroke={dark} strokeWidth="5" />
          {[-380, -336, -292, -248].map((y) => (
            <circle key={y} cx="0" cy={y} r="4.5" fill="white" />
          ))}
        </>
      )}
      {outfit === "knit" && (
        <>
          <path d="M-32-463C-20-436 20-436 32-463C12-452-12-452-32-463Z" fill={skin} />
          <path d="M-34-465C-20-430 20-430 34-465" fill="none" stroke={shade(top, -0.1)} strokeWidth="13" strokeLinecap="round" />
          {[-390, -356, -322, -288, -254].map((y) => (
            <path key={y} d={`M-70 ${y}Q0 ${y + 12} 70 ${y}`} fill="none" stroke={shade(top, 0.22)} strokeWidth="4" strokeDasharray="10 12" opacity="0.7" />
          ))}
        </>
      )}
      {look.badge && (
        <>
          <path d="M-34-456L2-322L34-456" fill="none" stroke={outfit === "coat" ? "#e2553f" : "#f3f7ff"} strokeWidth="5" opacity="0.9" />
          <rect x="-22" y="-326" width="48" height="60" rx="7" fill="white" stroke="#c4d0e6" strokeWidth="3" />
          <circle cx="2" cy="-304" r="9" fill="#82b4ff" />
          <path d="M-12-282H16" stroke="#9db2d6" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

function Hand({ at: [x, y], from: [fx, fy], color, palm, side }: { at: Point; from: Point; color: string; palm: boolean; side: number }) {
  const turn = (Math.atan2(y - fy, x - fx) * 180) / Math.PI + 90;
  const dark = shade(color, -0.14);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {palm ? (
        <g stroke={color} strokeWidth="11" strokeLinecap="round">
          <path d={`M-13-12L-17-34M-4-14L-5-42M6-14L7-41M15-11L19-31M${-side * 12} 2L${-side * 30}-12`} />
          <circle r="19" cy="-4" fill={color} stroke="none" />
        </g>
      ) : (
        <>
          <ellipse rx="20" ry="22" cy="-6" fill={color} />
          <path d={`M${-side * 4}-10L${-side * 16}-17`} stroke={dark} strokeWidth="8" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

export type PersonProps = {
  who: Who;
  x: number;
  /** Where the feet are. */
  y: number;
  scale?: number;
  /** The pose before, the pose now, and how far in between. */
  pose: [Pose, Pose, number];
  mood: Mood;
  /** How far the mouth is open, from 0 to 1. */
  talk?: number;
  time: number;
  /** Where the eyes look, each from -1 to 1. */
  eyes?: Point;
  /** How far the person has walked. */
  walked?: number;
  opacity?: number;
  /** Something in the right hand, or between both hands, around 0, 0. */
  holds?: React.ReactNode;
};

export function Person({ who, x, y, scale = 1, pose, mood, talk = 0, time, eyes = [0, 0], walked, opacity = 1, holds }: PersonProps) {
  const look: Look = PEOPLE[who];
  const s = scale * (look.small ?? 1);
  const phase = who.length * 900 + who.charCodeAt(0) * 70;
  const breath = Math.sin((time + phase) / 620) * 2.4;
  const [before, now, part] = pose;
  const still = part >= 1;
  const hands = [0, 1].map((i): Point => {
    const [a, b] = [POSES[before][i], POSES[now][i]];
    let [hx, hy] = [mix(a[0], b[0], part), mix(a[1], b[1], part)];
    if (now === "wave" && i === 1) hx += Math.sin(time / 130) * 24 * part;
    if (now === "type") hy += Math.sin(time / 75 + i * 2.4) * 6 * part;
    if (now === "cheer") hy += Math.sin(time / 120) * 12 * part;
    if (talk > 0 && still && !["type", "phone", "think", "hold", "read"].includes(now)) {
      hx += Math.sin((time + phase) / 310 + i) * 5;
      hy += Math.sin((time + phase) / 270 + i * 2) * 7;
    }
    if (now === "rest" && walked !== undefined) hx += Math.sin(walked / 46) * 34 * (i ? 1 : -1);
    return [hx, hy + breath];
  });
  const shoulders: Point[] = [[-74, -422 + breath], [74, -422 + breath]];
  const arms = [0, 1].map((i) => elbow(shoulders[i], hands[i], i ? 1 : -1));
  const both = now === "hold" || now === "read";
  const short = look.outfit === "scrubs";
  const sleeve = look.outfit === "coat" ? "#eef3fb" : look.top;
  const swing = walked === undefined ? 0 : Math.sin(walked / 46) * 42;
  const tilt = Math.sin((time + phase) / 1300) * 1.6 + (now === "think" ? 4 * part : 0) + (talk > 0 ? Math.sin(time / 420) * 1.5 : 0);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <ellipse cx="0" cy="2" rx="112" ry="15" fill="#0a1a3c" opacity="0.18" />
      {[-1, 1].map((side) => (
        <g key={side}>
          <path d={`M${side * 35}-222L${side * 37 + swing * side}-26`} stroke={side === 1 ? shade(look.legs, -0.14) : look.legs} strokeWidth="56" strokeLinecap="round" />
          <path
            d={`M${side * 37 + swing * side - 27} 2C${side * 37 + swing * side - 29}-30 ${side * 37 + swing * side + 24}-32 ${side * 37 + swing * side + 29} 2Z`}
            fill={look.shoes ?? "#17203c"}
          />
        </g>
      ))}
      <g transform={`translate(0 ${breath - 636 + 76}) rotate(${tilt} 0 70)`}>
        <BackHair hair={look.hair} color={look.hairColor} />
      </g>
      <path d="M-26-500H26V-444C14-430-14-430-26-444Z" fill={shade(look.skin, -0.13)} />
      <g transform={`translate(0 ${breath * 0.6})`}>
        <Torso look={look} />
      </g>
      <g transform={`translate(0 ${breath - 636 + 76}) rotate(${tilt} 0 70)`}>
        {look.hair !== "scarf" && look.hair !== "hood" && (
          <>
            <circle cx="-67" cy="2" r="15" fill={shade(look.skin, -0.07)} />
            <circle cx="67" cy="2" r="15" fill={shade(look.skin, -0.07)} />
          </>
        )}
        <path d="M-66-12C-66-84 66-84 66-12C66 50 38 84 0 84C-38 84-66 50-66-12Z" fill={look.skin} />
        <Face look={look} mood={mood} talk={talk} time={time} eyes={eyes} />
        <FrontHair hair={look.hair} color={look.hairColor} />
      </g>
      {arms.map(({ elbow: e, hand }, i) => {
        const color = i ? shade(sleeve, -0.07) : sleeve;
        const [sx, sy] = shoulders[i];
        const palm = PALMS.includes(now) && part > 0.5 && (i === 1 ? now !== "showLeft" : !["wave", "show", "stop"].includes(now));
        const cuff: Point = [mix(e[0], hand[0], 0.8), mix(e[1], hand[1], 0.8)];
        const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
        return (
          <g key={i}>
            {i === 0 && holds && both && <g transform={`translate(0 ${hand[1] - 6})`}>{holds}</g>}
            {i === 1 && holds && !both && <g transform={`translate(${hand[0]} ${hand[1] - 20})`}>{holds}</g>}
            <path d={`M${sx} ${sy}L${e[0]} ${e[1]}L${hand[0]} ${hand[1]}`} stroke={look.skin} strokeWidth="32" {...line} />
            <path
              d={short ? `M${sx} ${sy}L${mix(sx, e[0], 0.72)} ${mix(sy, e[1], 0.72)}` : `M${sx} ${sy}L${e[0]} ${e[1]}L${cuff[0]} ${cuff[1]}`}
              stroke={shade(sleeve, -0.17)}
              strokeWidth="49"
              {...line}
            />
            <path
              d={short ? `M${sx} ${sy}L${mix(sx, e[0], 0.72)} ${mix(sy, e[1], 0.72)}` : `M${sx} ${sy}L${e[0]} ${e[1]}L${cuff[0]} ${cuff[1]}`}
              stroke={color}
              strokeWidth="43"
              {...line}
            />
            <Hand at={hand} from={e} color={look.skin} palm={palm} side={i ? 1 : -1} />
          </g>
        );
      })}
    </g>
  );
}
