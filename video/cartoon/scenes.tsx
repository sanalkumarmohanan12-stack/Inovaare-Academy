import { useContext } from "react";
import { CARD, LINE, MUTED, TONES, Video, appear, ease, glow, useCue, useRise, useTime } from "../src/kit";
import { spokenAt, type Word } from "../src/scene";
import { Person, type Mood, type Pose } from "./people";
import type { Actor, Bubble, Card, Move, Prop, Scene, Side } from "./scene";
import { SETS, type SetName } from "./sets";
import { Thing, type ThingName } from "./things";

type Of<T extends Scene["type"]> = { scene: Extract<Scene, { type: T }> };

const WIDTH = 1740;
const HEIGHT = 850;

/** How far a mouth is open while the voice speaks. */
function mouth(words: Word[], time: number) {
  const word = words.find((w) => time >= w.start && time < w.end);
  return word ? 0.2 + Math.abs(Math.sin((time - word.start) / 72 + 0.5)) * 0.75 : 0;
}

/** What someone does now, from the moves they have made. */
function useActing() {
  const { words } = useContext(Video);
  const time = useTime();
  return (start: { x: number; pose?: Pose; mood?: Mood; holds?: ThingName }, moves: Move[] = []) => {
    let pose: Pose = start.pose ?? "rest";
    let before: Pose = pose;
    let part = 1;
    let { x, holds }: { x: number; holds?: ThingName | null } = start;
    let mood = start.mood ?? "happy";
    let walked: number | undefined;
    for (const move of moves) {
      const from = Math.max(0, (spokenAt(words, move.at) ?? 0) - 120);
      if (time < from) break;
      if (move.pose) {
        before = pose;
        pose = move.pose;
        part = ease(time, from, 420);
      }
      if (move.mood) mood = move.mood;
      if (move.holds !== undefined) holds = move.holds;
      if (move.x !== undefined) {
        const length = Math.abs(move.x - x) * 2.8;
        const way = ease(time, from, length);
        if (way < 1) walked = way * (move.x - x);
        x += way * (move.x - x);
      }
    }
    return { x, mood, walked, holds, pose: [before, pose, part] as [Pose, Pose, number] };
  };
}

/** A thing in someone's hands. */
function Held({ name, time }: { name: ThingName; time: number }) {
  return (
    <g transform={name === "phone" ? "translate(4 -6) rotate(12) scale(0.62)" : "scale(0.95)"}>
      <Thing name={name} time={time} />
    </g>
  );
}

function Actors({ people, bubbles = [], front }: { people: Actor[]; bubbles?: Bubble[]; front: boolean }) {
  const time = useTime();
  const cue = useCue();
  const acting = useActing();
  const { words } = useContext(Video);
  return people
    .filter((p) => !!p.front === front)
    .map((person) => {
      const { who, y = 800, scale = 1, at, voice } = person;
      const now = acting(person, person.moves);
      let { x, walked } = now;
      if (at) {
        const from = cue(at);
        if (time < from) return null;
        const side = x < WIDTH / 2 ? -180 : WIDTH + 180;
        const way = ease(time, from, Math.abs(x - side) * 2.4);
        if (way < 1) {
          walked = way * (x - side);
          x = side + way * (x - side);
        }
      }
      const says = bubbles.some((b) => b.who === who && !b.thought && time > cue(b.at) && time < cue(b.at) + 300 + b.text.length * 45);
      // Eyes follow whoever moves or talks, and wander a little.
      const look = Math.sin(time / 1700 + x) * 0.5;
      return (
        <Person
          key={who}
          who={who}
          x={x}
          y={y}
          scale={scale}
          pose={now.pose}
          mood={now.mood}
          talk={voice ? mouth(words, time) : says ? 0.2 + Math.abs(Math.sin(time / 85)) * 0.6 : 0}
          time={time}
          eyes={[look, 0]}
          walked={walked}
          holds={now.holds && <Held name={now.holds} time={time} />}
        />
      );
    });
}

function Things({ things }: { things: Prop[] }) {
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  return things.map(({ thing, x, y, size = 1, at, untilAt, from }, i) => {
    const start = at ? cue(at) : -1000;
    const progress = at ? rise(start) : 1;
    const gone = untilAt ? ease(time, cue(untilAt), 300) : 0;
    if (time < start || gone === 1) return null;
    const way = from ? ease(time, start, 900) : 1;
    const [px, py] = from ? [from[0] + (x - from[0]) * way, from[1] + (y - from[1]) * way - Math.sin(way * Math.PI) * 70] : [x, y];
    return (
      <g key={i} opacity={1 - gone} transform={`translate(${px} ${py + Math.sin(time / 700 + i) * 4}) scale(${size * (0.4 + 0.6 * progress)})`}>
        <Thing name={thing} time={time} />
      </g>
    );
  });
}

function Bubbles({ bubbles }: { bubbles: Bubble[] }) {
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  return bubbles.map(({ x, y, to, text, at, untilAt, thought }, i) => {
    const start = at ? cue(at) : 0;
    const gone = untilAt ? ease(time, cue(untilAt), 250) : 0;
    if (time < start || gone === 1) return null;
    const progress = rise(start);
    const [dx, dy] = [to[0] - x, to[1] - y];
    const far = Math.hypot(dx, dy);
    const [nx, ny] = [-dy / far, dx / far];
    return (
      <div key={i} style={{ position: "absolute", left: 0, top: 0, opacity: Math.min(1, progress * 1.5) * (1 - gone) }}>
        <svg width={WIDTH} height={HEIGHT} style={{ position: "absolute", overflow: "visible" }} fill="white">
          {thought ? (
            [0.62, 0.8, 0.94].map((part, k) => <circle key={part} cx={x + dx * part} cy={y + dy * part} r={[15, 10, 6][k]} />)
          ) : (
            <path d={`M${x + nx * 26} ${y + ny * 26}L${x + dx * 0.94} ${y + dy * 0.94}L${x - nx * 26} ${y - ny * 26}Z`} />
          )}
        </svg>
        <div
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: "max-content",
            maxWidth: 520,
            transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * progress})`,
            borderRadius: thought ? 60 : 30,
            padding: "20px 32px",
            background: "white",
            boxShadow: "0 12px 26px rgb(10 26 60 / 0.16)",
            color: "#14224a",
            fontSize: 38,
            fontWeight: 650,
            lineHeight: 1.2,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          {text}
        </div>
      </div>
    );
  });
}

function Picture({ name, size, time }: { name: ThingName; size: number; time: number }) {
  return (
    <svg viewBox="-80 -80 160 160" width={size} height={size} style={{ flex: "none", overflow: "visible" }}>
      <Thing name={name} time={time} />
    </svg>
  );
}

/** The card at the bottom of a story. A new one takes the place of the one before. */
function Notes({ notes }: { notes: (Card & { at: string })[] }) {
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  const starts = notes.map((n) => cue(n.at));
  return notes.map((note, i) => {
    const next = starts[i + 1] ?? Infinity;
    if (time < starts[i] || time > next + 250) return null;
    const progress = rise(starts[i]);
    const tone = TONES[note.tone ?? "navy"];
    return (
      <div key={i} style={{ position: "absolute", left: 0, right: 0, bottom: 26, display: "grid", justifyItems: "center", opacity: next === Infinity ? 1 : 1 - ease(time, next, 220) }}>
        <div
          style={{
            ...appear(progress, 60),
            display: "flex",
            alignItems: "center",
            gap: 26,
            maxWidth: 1480,
            borderRadius: 26,
            borderLeft: `12px solid ${tone.main}`,
            padding: "18px 38px 18px 28px",
            background: "rgb(14 35 80 / 0.96)",
            boxShadow: "0 16px 40px rgb(4 11 34 / 0.35)",
          }}
        >
          {note.thing && <Picture name={note.thing} size={92} time={time} />}
          <div>
            <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.15 }}>{note.title}</div>
            {note.text && <div style={{ marginTop: 4, color: "#d3e3ff", fontSize: 36, lineHeight: 1.25 }}>{note.text}</div>}
          </div>
        </div>
      </div>
    );
  });
}

/** A place, with a slow move of the camera towards it. */
function Place({ set, children, over, box, still }: { set: SetName; children?: React.ReactNode; over?: React.ReactNode; box: React.CSSProperties; still?: boolean }) {
  const time = useTime();
  const { length } = useContext(Video);
  const zoom = still ? 1 : 1 + 0.035 * ease(time, 0, length);
  return (
    <div style={{ position: "absolute", overflow: "hidden", borderRadius: 34, boxShadow: "0 0 0 6px #ffffff24, 0 24px 60px rgb(4 11 34 / 0.45)", ...box }}>
      <div style={{ position: "absolute", width: WIDTH, height: HEIGHT, transform: `scale(${zoom})`, transformOrigin: "50% 60%" }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} style={{ position: "absolute" }} fontFamily="'Source Sans 3 Variable'">
          {SETS[set].back(time)}
          {children}
        </svg>
        {over}
      </div>
    </div>
  );
}

const FRAME = { left: 90, top: 164, width: WIDTH, height: HEIGHT };

export function Story({ scene }: Of<"story">) {
  const { set, people = [], things = [], bubbles = [], notes = [], darkAt } = scene;
  const { bare } = useContext(Video) as { bare?: boolean };
  const time = useTime();
  const cue = useCue();
  const dark = darkAt ? ease(time, cue(darkAt), 1500) * 0.42 : 0;
  const { front } = SETS[set] as { front?: (t: number) => React.ReactNode };
  return (
    <div style={bare ? { position: "absolute", left: -90, top: -164 } : undefined}>
      <Place
        set={set}
        box={bare ? { ...FRAME, borderRadius: 0, boxShadow: "none" } : FRAME}
        still={bare}
        over={<Bubbles bubbles={bubbles} />}
      >
        <Actors people={people} bubbles={bubbles} front={false} />
        {front?.(time)}
        <Actors people={people} bubbles={bubbles} front />
        <rect width={WIDTH} height={HEIGHT} fill="#0a1638" opacity={dark} />
        <Things things={things} />
      </Place>
      <div style={{ position: "absolute", ...FRAME }}>
        <Notes notes={notes} />
      </div>
    </div>
  );
}

export function Opening({ scene }: Of<"opening">) {
  const { title, number, part, objective, thing } = scene;
  const rise = useRise();
  const time = useTime();
  const { words } = useContext(Video);
  const settled = ease(time, 2600, 500);
  return (
    <>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute" }}>
        <rect width="1920" height="1080" fill="#153c8c" />
        <circle cx="1440" cy="560" r="520" fill="#1f54b8" />
        <circle cx="1440" cy="560" r="400" fill="#2d6ad6" />
        <circle cx="1440" cy="560" r="280" fill="#4a89f0" />
        <ellipse cx="1440" cy="992" rx="380" ry="40" fill="#0f2f70" />
        {Array.from({ length: 18 }, (_, i) => (
          <circle key={i} cx={(i * 397 + 60) % 1920} cy={1080 - ((time / (24 + (i % 5) * 7) + i * 131) % 1140)} r={4 + (i % 4) * 4} fill="white" opacity="0.12" />
        ))}
        <Person who="ava" x={1440} y={980} scale={1.28} pose={settled === 0 ? ["rest", "wave", ease(time, 200, 400)] : ["wave", "show", settled]} mood="happy" talk={mouth(words, time)} time={time} eyes={[Math.sin(time / 1500) * 0.4, 0]} />
        <g transform={`translate(1765 ${420 + Math.sin(time / 600) * 10}) scale(${1.5 * rise(700)})`}>
          <Thing name={thing} time={time} />
        </g>
      </svg>
      <div data-fit="scene" style={{ position: "absolute", left: 110, top: 0, width: 960, height: 1080, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ ...appear(rise(100)), width: "max-content", borderRadius: 99, padding: "10px 28px", background: "#ffffff24", color: "#ffe3a3", fontSize: 36, fontWeight: 700 }}>
          {number} · {part}
        </div>
        <div style={{ ...appear(rise(300)), marginTop: 30, fontSize: 104, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.02em", textWrap: "balance" }}>{title}</div>
        <div style={{ ...appear(rise(900)), marginTop: 40, borderLeft: "10px solid #ffc65c", paddingLeft: 28, color: "#e3edff", fontSize: 44, lineHeight: 1.28, textWrap: "balance" }}>{objective}</div>
      </div>
    </>
  );
}

function CardBox({ card, order, big, style }: { card: Card; order: number; big: boolean; style?: React.CSSProperties }) {
  const cue = useCue()(card.at, order);
  const progress = useRise()(cue);
  const time = useTime();
  const tone = TONES[card.tone ?? "navy"];
  return (
    <div
      data-fit={card.title}
      style={{
        ...appear(progress),
        display: "flex",
        alignItems: "center",
        gap: big ? 34 : 24,
        minWidth: 0,
        borderRadius: 26,
        border: `2px solid ${LINE}`,
        borderLeft: `10px solid ${tone.main}`,
        padding: big ? "18px 34px" : "16px 26px",
        background: CARD,
        boxShadow: glow(time, cue, tone.main),
        ...style,
      }}
    >
      {card.thing && <Picture name={card.thing} size={big ? 132 : 106} time={time} />}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: big ? 48 : 40, fontWeight: 720, lineHeight: 1.14 }}>{card.title}</div>
        {card.text && <div style={{ marginTop: 6, color: "#d3e0f7", fontSize: big ? 37 : 32, lineHeight: 1.25 }}>{card.text}</div>}
      </div>
    </div>
  );
}

/** The presenter on the left, and cards with pictures on the right. Until the first card, the presenter is in the middle. */
export function Host({ scene }: Of<"host">) {
  const { who = "ava", columns = 1, cards, moves, footer } = scene;
  const { words } = useContext(Video);
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  const now = useActing()({ x: 330, pose: "open" }, moves ?? [{ at: cards.find((c) => c.at)?.at ?? "", pose: "show" }]);
  const enter = ease(time, 0, 700);
  const first = Math.min(...[...cards, ...(footer ? [footer] : [])].map((c, i) => cue(c.at, i)));
  const aside = first > 3000 ? ease(time, first - 1300, 1300) : 1;
  const shift = (1 - aside) * 630;
  const walked = aside > 0 && aside < 1 ? aside * 630 : now.walked;
  const rows = Math.ceil(cards.length / columns);
  return (
    <>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute" }}>
        <g transform={`translate(${shift} 0)`}>
          <circle cx="330" cy="600" r={330 * enter} fill="#1b4aa8" />
          <circle cx="330" cy="600" r={235 * enter} fill="#2a63cf" />
          <ellipse cx="330" cy="1012" rx="230" ry="22" fill="#091a40" />
        </g>
        {/* What the cards will be about. */}
        {aside < 1 &&
          cards.map(({ thing, title }, i) => {
            if (!thing) return null;
            const side = i === 1 || i === 2 ? 1 : -1;
            const high = cards.length > 2 && i > 1;
            return (
              <g
                key={title}
                opacity={1 - aside}
                transform={`translate(${960 + side * (high ? 640 : 520)} ${(high ? 400 : 720) + Math.sin(time / 650 + i * 1.7) * 16}) scale(${1.9 * rise(700 + i * 260) * (1 - aside * 0.5)})`}
              >
                <Thing name={thing} time={time} />
              </g>
            );
          })}
        <Person who={who} x={now.x + shift} y={1004} scale={1.18} pose={now.pose} mood={now.mood} walked={walked} talk={mouth(words, time)} time={time} eyes={[time > cue(cards[0].at) ? 0.6 : 0, 0]} />
      </svg>
      <div style={{ position: "absolute", left: 670, right: 90, top: 190, bottom: 60, display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ flex: 1, minHeight: 0, display: "grid", gap: 24, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, maxHeight: rows < 3 ? 520 : undefined, margin: rows < 3 ? "auto 0" : undefined }}>
          {cards.map((card, i) => (
            <CardBox key={card.title} card={card} order={i} big={columns === 1} />
          ))}
        </div>
        {footer && <CardBox card={{ tone: "amber", ...footer }} order={cards.length} big={false} style={{ background: TONES[footer.tone ?? "amber"].soft }} />}
      </div>
    </>
  );
}

/** Someone in the middle, with everything that is about them on both sides. */
export function Orbit({ scene }: Of<"orbit">) {
  const { who, mood = "happy", items, middleAt, left, right } = scene;
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  const half = Math.ceil(items.length / 2);
  const tight = half > 5;
  const column = (list: Card[], side: "left" | "right", title?: string) => (
    <div style={{ position: "absolute", [side]: 90, top: 178, bottom: 56, width: 590, display: "flex", flexDirection: "column", gap: tight ? 12 : 20 }}>
      {title && <div style={{ ...appear(rise(200)), color: "#ffdf9f", fontSize: 36, fontWeight: 700 }}>{title}</div>}
      {list.map((item, i) => {
        const from = cue(item.at, i);
        const progress = rise(from);
        const tone = TONES[item.tone ?? "navy"];
        return (
          <div
            key={item.title}
            data-fit={item.title}
            style={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              alignItems: "center",
              gap: 20,
              opacity: Math.min(1, progress * 1.4),
              transform: `translateX(${(1 - progress) * (side === "left" ? 160 : -160)}px) scale(${0.8 + progress * 0.2})`,
              borderRadius: 99,
              border: `2px solid ${LINE}`,
              padding: "4px 30px 4px 16px",
              background: CARD,
              boxShadow: glow(time, from, tone.main),
            }}
          >
            {item.thing && <Picture name={item.thing} size={tight ? 62 : 92} time={time} />}
            <div>
              <div style={{ fontSize: tight ? 34 : 40, fontWeight: 680, lineHeight: 1.12 }}>{item.title}</div>
              {item.text && <div style={{ color: MUTED, fontSize: 30, lineHeight: 1.2 }}>{item.text}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
  const lit = middleAt ? ease(time, cue(middleAt), 500) : 1;
  return (
    <>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute" }}>
        <circle cx="960" cy="590" r="262" fill="#1b4aa8" />
        <circle cx="960" cy="590" r={200 + Math.sin(time / 600) * 4} fill="#2a63cf" />
        {[0, 1, 2].map((i) => {
          const part = ((time / 3200 + i / 3) % 1) * lit;
          return <circle key={i} cx="960" cy="590" r={262 + part * 110} fill="none" stroke="#82b4ff" strokeWidth="4" opacity={(1 - part) * 0.4} />;
        })}
        <ellipse cx="960" cy="1000" rx="190" ry="20" fill="#091a40" />
        <Person who={who} x={960} y={992} scale={1.16} pose={["rest", "open", ease(time, 700, 500)]} mood={mood} time={time} eyes={[Math.sin(time / 900), 0]} />
      </svg>
      {column(items.slice(0, half), "left", left)}
      {column(items.slice(half), "right", right)}
    </>
  );
}

function Half({ side, order }: { side: Side; order: number }) {
  const time = useTime();
  const cue = useCue()(side.at, order);
  const rise = useRise();
  const progress = rise(cue);
  const tone = TONES[side.right ? "green" : "red"];
  return (
    <div style={{ ...appear(progress, 50), position: "relative", flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 30, border: `5px solid ${tone.main}`, background: CARD }}>
      <div style={{ position: "relative", height: 400, flex: "none", overflow: "hidden" }}>
        <svg viewBox="390 90 960 480" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" fontFamily="'Source Sans 3 Variable'">
          {SETS[side.set].back(time)}
          <Person who={side.who} x={800} y={790} pose={["rest", side.pose ?? "rest", ease(time, cue + 300, 450)]} mood={side.mood ?? "happy"} time={time} eyes={[side.thing ? 0.7 : 0, 0]} holds={side.holds && <Held name={side.holds} time={time} />} />
          {side.thing && (
            <g transform={`translate(1120 ${330 + Math.sin(time / 600) * 8}) scale(${1.45 * rise(cue + 400)})`}>
              <Thing name={side.thing} time={time} />
            </g>
          )}
        </svg>
        <svg viewBox="-60 -60 120 120" width="96" height="96" style={{ position: "absolute", left: 24, top: 24 }}>
          <Thing name={side.right ? "tick" : "cross"} time={time} />
        </svg>
      </div>
      <div data-fit={side.title} style={{ position: "relative", flex: 1, minHeight: 0, padding: "20px 34px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 12 }}>
        <div style={{ color: tone.deep, fontSize: 46, fontWeight: 760, lineHeight: 1.12 }}>{side.title}</div>
        {side.lines.map((line, i) => (
          <Line key={line.title} line={line} order={i + 2} color={tone.main} />
        ))}
      </div>
    </div>
  );
}

function Line({ line, order, color }: { line: Card; order: number; color: string }) {
  const progress = useRise()(useCue()(line.at, order));
  return (
    <div style={{ ...appear(progress, 18), display: "flex", gap: 18, fontSize: 38, lineHeight: 1.22 }}>
      <span style={{ flex: "none", marginTop: 16, width: 14, height: 14, borderRadius: 9, background: color }} />
      <span>{line.title}</span>
    </div>
  );
}

/** The wrong way and the right way. */
export function Split({ scene }: Of<"split">) {
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 176, bottom: 56, display: "flex", flexDirection: "column", gap: 26 }}>
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 36 }}>
        <Half side={scene.left} order={0} />
        <Half side={scene.right} order={1} />
      </div>
      {scene.footer && <CardBox card={{ tone: "amber", ...scene.footer }} order={4} big={false} style={{ background: TONES[scene.footer.tone ?? "amber"].soft }} />}
    </div>
  );
}

/** Someone walks from stop to stop. */
export function Road({ scene }: Of<"road">) {
  const { who = "ava", stops } = scene;
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  const { words } = useContext(Video);
  const step = 1700 / stops.length;
  const place = (i: number) => 110 + step * (i + 0.5);
  let x = -120;
  let walked: number | undefined;
  stops.forEach((stop, i) => {
    const way = ease(time, cue(stop.at) - 300, 1300);
    if (way > 0 && way < 1) walked = way * 520;
    x += way * (place(i) - x);
  });
  return (
    <>
      <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{ position: "absolute" }}>
        <path d="M0 946H1920V1080H0Z" fill="#183a7e" />
        <path d="M0 946H1920" stroke="#3d6cc4" strokeWidth="8" />
        <path d={`M${-((time / 40) % 90)} 1016H2010`} stroke="#ffc65c" strokeWidth="8" strokeDasharray="50 40" opacity="0.8" />
        {stops.map((stop, i) => {
          const on = ease(time, cue(stop.at), 400);
          return (
            <g key={stop.title}>
              <path d={`M${place(i)} 560V946`} stroke={TONES[stop.tone ?? "navy"].main} strokeWidth="6" strokeDasharray="4 16" strokeLinecap="round" opacity={on * 0.7} />
              <circle cx={place(i)} cy="946" r={14 + on * 10} fill={on ? TONES[stop.tone ?? "navy"].main : "#3d6cc4"} />
            </g>
          );
        })}
        <Person who={who} x={x} y={968} scale={0.6} pose={["rest", "rest", 1]} mood="happy" talk={who === "ava" ? mouth(words, time) : 0} time={time} walked={walked} />
      </svg>
      {stops.map((stop, i) => {
        const tone = TONES[stop.tone ?? "navy"];
        const progress = rise(cue(stop.at));
        return (
          <div
            key={stop.title}
            data-fit={stop.title}
            style={{
              ...appear(progress, 60),
              position: "absolute",
              left: place(i) - step / 2 + 14,
              width: step - 28,
              top: 186,
              height: 350,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 28,
              border: `2px solid ${LINE}`,
              borderTop: `10px solid ${tone.main}`,
              padding: "8px 20px",
              background: CARD,
              boxShadow: glow(time, cue(stop.at), tone.main),
              textAlign: "center",
            }}
          >
            {stop.thing && <Picture name={stop.thing} size={110} time={time} />}
            <div style={{ fontSize: 40, fontWeight: 740, lineHeight: 1.12, textWrap: "balance" }}>{stop.title}</div>
            {stop.text && <div style={{ color: "#d3e0f7", fontSize: 31, lineHeight: 1.22, textWrap: "balance" }}>{stop.text}</div>}
          </div>
        );
      })}
    </>
  );
}
