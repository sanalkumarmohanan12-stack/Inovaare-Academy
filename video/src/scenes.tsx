import { interpolateColors } from "remotion";
import { useContext } from "react";
import { CARD, Disc, Icon, INK, LINE, MUTED, Row, TONES, TRACK, Video, appear, ease, glow, useCue, useRise, useTime } from "./kit";
import type { Item, Scene } from "./scene";

type Of<T extends Scene["type"]> = { scene: Extract<Scene, { type: T }> };

const mix = (part: number, from: string, to: string) => interpolateColors(part, [0, 1], [from, to]);

const fill: React.CSSProperties = { position: "absolute", left: 90, right: 90, top: 190, bottom: 80 };
const column = (gap: number): React.CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  gap,
});

export function Cover({ scene }: Of<"cover">) {
  const rise = useRise();
  const time = useTime();
  const [a, b, c] = [rise(150), rise(450), rise(900)];
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", gap: 110, padding: "0 130px" }}>
      <div style={{ position: "relative", flex: "none", width: 520, height: 520 }}>
        {[0, 1, 2].map((ring) => (
          <div
            key={ring}
            style={{
              position: "absolute",
              inset: ring * 62,
              border: `4px ${ring === 1 ? "dashed" : "solid"} ${TONES.teal.main}`,
              borderRadius: "50%",
              opacity: (0.2 + ring * 0.12) * a,
              transform: `rotate(${(ring % 2 ? -1 : 1) * time * 0.006}deg) scale(${0.7 + 0.3 * a})`,
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            inset: 150,
            display: "grid",
            placeItems: "center",
            borderRadius: 64,
            background: TONES.navy.fill,
            transform: `scale(${0.5 + 0.5 * a})`,
            opacity: a,
          }}
        >
          <Icon name={scene.icon} size={124} color="white" />
        </div>
      </div>
      <div>
        <div style={{ ...appear(a), color: TONES.teal.deep, fontSize: 36, fontWeight: 650 }}>
          {scene.number}: {scene.part}
        </div>
        <div style={{ ...appear(b), marginTop: 14, fontSize: 92, fontWeight: 750, lineHeight: 1.04, textWrap: "balance" }}>
          {scene.title.replaceAll("-", "\u2011")}
        </div>
        <div
          style={{
            ...appear(c),
            display: "flex",
            alignItems: "center",
            gap: 24,
            marginTop: 44,
            borderRadius: 20,
            padding: "24px 30px",
            background: TONES.teal.soft,
            fontSize: 36,
            lineHeight: 1.3,
          }}
        >
          <Icon name="Target" size={54} color={TONES.teal.main} />
          {scene.objective}
        </div>
      </div>
    </div>
  );
}

function Tile({ item, order, big }: { item: Item; order: number; big: boolean }) {
  const start = useCue()(item.at, order);
  const progress = useRise()(start);
  const time = useTime();
  const tone = item.tone ?? "teal";
  return (
    <div
      style={{
        ...appear(progress),
        display: "flex",
        flexDirection: "column",
        gap: big ? 22 : 16,
        justifyContent: "center",
        border: `2px solid ${LINE}`,
        borderTop: `8px solid ${TONES[tone].main}`,
        borderRadius: 22,
        padding: big ? "30px 34px" : "22px 28px",
        background: CARD,
        boxShadow: glow(time, start, TONES[tone].main),
      }}
    >
      {item.icon && <Disc icon={item.icon} tone={tone} size={big ? 104 : 88} />}
      <div>
        <div style={{ fontSize: big ? 45 : 40, fontWeight: 700, lineHeight: 1.15 }}>{item.title}</div>
        {item.text && (
          <div style={{ marginTop: 8, color: MUTED, fontSize: big ? 35 : 32, lineHeight: 1.25 }}>{item.text}</div>
        )}
      </div>
    </div>
  );
}

export function Tiles({ scene }: Of<"tiles">) {
  const rows = Math.ceil(scene.items.length / scene.columns);
  return (
    <div data-fit="scene" style={{ ...fill, ...column(28) }}>
      <div
        style={{
          display: "grid",
          flex: rows > 1 ? 1 : undefined,
          gridTemplateColumns: `repeat(${scene.columns}, 1fr)`,
          gridAutoRows: rows > 1 ? "1fr" : "minmax(430px, auto)",
          gap: 28,
        }}
      >
        {scene.items.map((item, i) => (
          <Tile key={item.title} item={item} order={i} big={rows === 1 || (scene.columns < 4 && !scene.footer)} />
        ))}
      </div>
      {scene.footer && <Row item={scene.footer} order={scene.items.length} />}
    </div>
  );
}

export function Compare({ scene }: Of<"compare">) {
  const cue = useCue();
  const rise = useRise();
  return (
    <div data-fit="scene" style={{ ...fill, ...column(28) }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 44 }}>
        {[scene.left, scene.right].map((panel, p) => {
          const tone = TONES[panel.tone];
          return (
            <div
              key={panel.title}
              style={{ ...appear(rise(cue(panel.at, p * 2))), borderRadius: 28, padding: 34, background: tone.soft }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 22, marginBottom: 26 }}>
                <Icon name={panel.icon} size={64} color={tone.main} />
                <div style={{ color: tone.deep, fontSize: 47, fontWeight: 700, lineHeight: 1.1 }}>{panel.title}</div>
              </div>
              <div style={column(18)}>
                {panel.items.map((item, i) => (
                  <Row key={item.title} item={{ tone: panel.tone, ...item }} order={p * 3 + i + 1} size={38} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {scene.footer && <Row item={scene.footer} order={8} />}
    </div>
  );
}

export function Layers({ scene }: Of<"layers">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  return (
    <div data-fit="scene" style={{ ...fill, ...column(22), alignItems: "center" }}>
      {scene.items.map((item, i) => {
        const start = cue(item.at, i);
        const tone = TONES[item.tone ?? "teal"];
        return (
          <div
            key={item.title}
            style={{
              ...appear(rise(start)),
              display: "flex",
              alignItems: "center",
              gap: 30,
              width: 1180 + i * 170,
              maxWidth: "100%",
              borderRadius: 22,
              padding: "26px 36px",
              background: tone.fill,
              color: "white",
              boxShadow: glow(time, start, tone.main),
            }}
          >
            {item.icon && <Icon name={item.icon} size={68} color="white" />}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 44, fontWeight: 700 }}>{item.title}</div>
              <div style={{ fontSize: 34, lineHeight: 1.3 }}>{item.text}</div>
            </div>
            {item.source && (
              <div style={{ borderRadius: 14, padding: "10px 20px", background: "rgb(255 255 255 / 0.18)", fontSize: 32, fontWeight: 600 }}>
                {item.source}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Lanes({ scene }: Of<"lanes">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  return (
    <div data-fit="scene" style={{ ...fill, ...column(24) }}>
      {scene.lanes.map((lane, i) => {
        const start = cue(lane.at, i * 3);
        const tone = TONES[lane.tone ?? "teal"];
        return (
          <div
            key={lane.title}
            style={{
              ...appear(rise(start)),
              display: "flex",
              alignItems: "center",
              gap: 24,
              borderRadius: 24,
              padding: "30px 28px",
              background: tone.soft,
            }}
          >
            <Icon name={lane.icon!} size={64} color={tone.main} />
            <div style={{ width: 320, color: tone.deep, fontSize: 40, fontWeight: 700, lineHeight: 1.1 }}>{lane.title}</div>
            {lane.steps.map((step, k) => {
              const own = start + 500 + k * 450;
              return (
                <div key={step} style={{ ...appear(rise(own)), display: "flex", flex: 1, alignItems: "center", gap: 16 }}>
                  {k > 0 && <Icon name="ChevronRight" size={44} color={tone.main} />}
                  <div
                    style={{
                      flex: 1,
                      border: `2px solid ${LINE}`,
                      borderRadius: 16,
                      padding: "18px 14px",
                      background: CARD,
                      fontSize: 34,
                      fontWeight: 600,
                      lineHeight: 1.15,
                      textAlign: "center",
                      boxShadow: glow(time, own, tone.main),
                    }}
                  >
                    {step}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      <Row item={scene.base} order={12} />
    </div>
  );
}

const band = (value: number) => (value <= 5 ? "green" : value <= 12 ? "amber" : "red");

export function Matrix({ scene }: Of<"matrix">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const bands = cue(scene.bandsAt);
  const mark = cue(scene.markAt);
  const size = 136;
  const pulse = 1 + 0.06 * Math.sin(time / 220) * ease(time, mark, 400);
  return (
    <div data-fit="scene" style={{ ...fill, display: "flex", alignItems: "center", gap: 90 }}>
      <div style={{ position: "relative", marginLeft: 70, width: size * 5 + 48, height: size * 5 + 48 }}>
        {Array.from({ length: 25 }, (_, i) => {
          const likelihood = (i % 5) + 1;
          const impact = 5 - Math.floor(i / 5);
          const value = likelihood * impact;
          const tone = TONES[band(value)];
          const on = rise(300 + (likelihood + 5 - impact) * 70);
          const color = ease(time, bands + value * 25, 350);
          const hit = scene.mark[0] === likelihood && scene.mark[1] === impact;
          const chosen = hit ? ease(time, mark, 350) : 0;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: (likelihood - 1) * (size + 12),
                top: (5 - impact) * (size + 12),
                display: "grid",
                placeItems: "center",
                width: size,
                height: size,
                border: `3px solid ${mix(color, LINE, tone.main)}`,
                borderRadius: 20,
                background: mix(chosen, mix(color, CARD, tone.soft), tone.fill),
                color: mix(chosen, mix(color, MUTED, tone.deep), "#ffffff"),
                fontSize: 42 + chosen * 22,
                fontWeight: 700,
                opacity: on,
                zIndex: hit ? 1 : 0,
                transform: `scale(${(0.6 + 0.4 * on) * (1 + chosen * 0.16) * (hit ? pulse : 1)})`,
              }}
            >
              {value}
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: -56, color: MUTED, fontSize: 32, fontWeight: 600, textAlign: "center" }}>
          Likelihood, 1 to 5
        </div>
        <div
          style={{
            position: "absolute",
            left: -70,
            top: "50%",
            color: MUTED,
            fontSize: 32,
            fontWeight: 600,
            transform: "translate(-50%, -50%) rotate(-90deg)",
            whiteSpace: "nowrap",
            marginLeft: 26,
          }}
        >
          Impact, 1 to 5
        </div>
      </div>
      <div style={{ flex: 1, ...column(24) }}>
        {scene.factors.map((item, i) => (
          <Row key={item.title} item={item} order={i + 2} />
        ))}
      </div>
    </div>
  );
}

export function Funnel({ scene }: Of<"funnel">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const universe = cue(scene.universeAt);
  const sample = cue(scene.sampleAt);
  const chosen = (i: number) => i % 33 === 7 && i < 990;
  const columns = 50;
  return (
    <div data-fit="scene" style={{ ...fill, display: "flex", alignItems: "center", gap: 70 }}>
      <div style={{ position: "relative", width: 1010, height: 780 }}>
        <div style={{ ...appear(rise(universe)), fontSize: 38, fontWeight: 700 }}>{scene.universe}</div>
        {Array.from({ length: 1000 }, (_, i) => {
          const on = ease(time, universe + 200 + (i % columns) * 9 + Math.floor(i / columns) * 25, 300);
          const pick = chosen(i);
          const index = Math.floor(i / 33);
          const move = pick ? ease(time, sample + index * 35, 800) : 0;
          const x = (i % columns) * 20 + 2;
          const y = Math.floor(i / columns) * 22 + 72;
          const toX = (index % 15) * 62 + 30;
          const toY = 640 + Math.floor(index / 15) * 62;
          const size = 14 + move * 28;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x + (toX - x) * move,
                top: y + (toY - y) * move,
                width: size,
                height: size,
                borderRadius: 4 + move * 6,
                background: pick && time > sample - 200 ? TONES.teal.main : "#5876ad",
                opacity: on * (pick ? 1 : 1 - 0.45 * ease(time, sample, 600)),
                zIndex: pick ? 1 : 0,
              }}
            />
          );
        })}
        <div style={{ ...appear(rise(sample)), position: "absolute", top: 548, fontSize: 38, fontWeight: 700, color: TONES.teal.deep }}>
          {scene.sample}
        </div>
      </div>
      <div style={{ flex: 1, ...column(22) }}>
        {scene.items.map((item, i) => (
          <Row key={item.title} item={item} order={i + 3} size={36} />
        ))}
      </div>
    </div>
  );
}

export function Score({ scene }: Of<"score">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const none = cue(scene.noneAt);
  const total = cue(scene.scoreAt);
  const share = scene.pass / (scene.pass + scene.fail);
  const grown = ease(time, total, 900);
  const around = 2 * Math.PI * 150;
  return (
    <div data-fit="scene" style={{ ...fill, display: "flex", alignItems: "center", gap: 80 }}>
      <div style={{ width: 620 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 18 }}>
          {Array.from({ length: scene.pass + scene.fail + scene.none }, (_, i) => {
            const kind = i < scene.pass ? "pass" : i < scene.pass + scene.fail ? "fail" : "none";
            const tone = TONES[kind === "pass" ? "green" : kind === "fail" ? "red" : "grey"];
            const on = rise(kind === "none" ? none + (i - scene.pass - scene.fail) * 80 : 400 + i * 80);
            return (
              <div
                key={i}
                style={{
                  display: "grid",
                  placeItems: "center",
                  height: 104,
                  border: `3px ${kind === "none" ? "dashed" : "solid"} ${tone.main}`,
                  borderRadius: 18,
                  background: tone.soft,
                  opacity: on,
                  transform: `scale(${0.5 + on * 0.5})`,
                }}
              >
                {kind === "none" ? (
                  <span style={{ color: tone.deep, fontSize: 32, fontWeight: 700 }}>N/A</span>
                ) : (
                  <Icon name={kind === "pass" ? "Check" : "X"} size={56} color={tone.main} />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ ...appear(rise(total)), position: "relative", flex: "none", width: 360, height: 360 }}>
        <svg width={360} height={360} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={180} cy={180} r={150} fill="none" stroke={TONES.red.fill} strokeWidth={36} />
          <circle
            cx={180}
            cy={180}
            r={150}
            fill="none"
            stroke={TONES.green.main}
            strokeWidth={36}
            strokeLinecap="round"
            strokeDasharray={`${around * share * grown} ${around}`}
          />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center" }}>
          <div style={{ fontSize: 84, fontWeight: 750, lineHeight: 1 }}>{Math.round(share * 100 * grown)}%</div>
          <div style={{ marginTop: 6, color: MUTED, fontSize: 36 }}>{scene.result}</div>
        </div>
      </div>
      <div style={{ flex: 1, ...column(22) }}>
        {scene.items.map((item, i) => (
          <Row key={item.title} item={item} order={i + 2} size={35} />
        ))}
      </div>
    </div>
  );
}

export function Gauge({ scene }: Of<"gauge">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const target = cue(scene.targetAt);
  const start = cue(scene.valueAt);
  const grown = ease(time, start, 1000);
  const low = 80;
  const place = (value: number) => ((value - low) / (100 - low)) * 100;
  const miss = scene.value < scene.target;
  const tone = TONES[miss ? "red" : "green"];
  return (
    <div data-fit="scene" style={{ ...fill, ...column(60) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 70 }}>
        <div style={{ ...appear(rise(start)), width: 360, textAlign: "center" }}>
          <div style={{ color: tone.main, fontSize: 170, fontWeight: 750, lineHeight: 1 }}>
            {Math.round(low + (scene.value - low) * grown)}%
          </div>
          <div style={{ color: MUTED, fontSize: 36 }}>{scene.result}</div>
        </div>
        <div style={{ position: "relative", flex: 1, height: 240 }}>
          <div style={{ position: "absolute", top: 100, left: 0, right: 0, height: 60, borderRadius: 30, background: TRACK, overflow: "hidden" }}>
            <div style={{ width: `${place(scene.value) * grown}%`, height: "100%", background: tone.main }} />
          </div>
          <div
            style={{
              position: "absolute",
              top: 60,
              left: `${place(scene.target)}%`,
              width: 8,
              height: 140,
              marginLeft: -4,
              borderRadius: 4,
              background: INK,
              opacity: rise(target),
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 4,
              left: `${place(scene.target)}%`,
              fontSize: 36,
              fontWeight: 700,
              opacity: rise(target),
              transform: "translateX(-50%)",
              whiteSpace: "nowrap",
            }}
          >
            Target {scene.target}%
          </div>
          {[80, 85, 90, 95, 100].map((value) => (
            <div
              key={value}
              style={{ position: "absolute", top: 204, left: `${place(value)}%`, color: MUTED, fontSize: 28, transform: "translateX(-50%)" }}
            >
              {value}%
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${scene.items.length}, 1fr)`, gap: 28 }}>
        {scene.items.map((item, i) => (
          <Row key={item.title} item={item} order={i + 4} size={36} />
        ))}
      </div>
    </div>
  );
}

export function Dashboard({ scene }: Of<"dashboard">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const path = cue(scene.pathAt);
  return (
    <div data-fit="scene" style={{ ...fill, ...column(40) }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${scene.cards.length}, 1fr)`, gap: 28 }}>
        {scene.cards.map((card, i) => {
          const start = cue(card.at, i * 2);
          const tone = TONES[card.tone ?? "teal"];
          const grown = ease(time, start + 200, 900);
          return (
            <div
              key={card.title}
              style={{
                ...appear(rise(start)),
                border: `2px solid ${LINE}`,
                borderRadius: 24,
                padding: "30px 32px",
                background: CARD,
                boxShadow: glow(time, start, tone.main),
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16, minHeight: 84 }}>
                <Icon name={card.icon!} size={52} color={tone.main} />
                <div style={{ fontSize: 38, fontWeight: 650, lineHeight: 1.12 }}>{card.title}</div>
              </div>
              <div style={{ margin: "16px 0 14px", color: tone.main, fontSize: 104, fontWeight: 750, lineHeight: 1 }}>
                {Math.round(parseInt(card.value) * grown)}%
              </div>
              <div style={{ height: 16, borderRadius: 8, background: TRACK, overflow: "hidden" }}>
                <div style={{ width: `${parseInt(card.value) * grown}%`, height: "100%", background: tone.main }} />
              </div>
              <div style={{ marginTop: 18, color: MUTED, fontSize: 33, lineHeight: 1.3 }}>{card.formula}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {scene.path.map((step, i) => {
          const start = path + i * 420;
          return (
            <div key={step} style={{ ...appear(rise(start)), display: "flex", flex: 1, alignItems: "center", gap: 16 }}>
              {i > 0 && <Icon name="ChevronRight" size={48} color={TONES.navy.main} />}
              <div
                style={{
                  flex: 1,
                  borderRadius: 18,
                  padding: "24px 12px",
                  background: TONES.navy.fill,
                  color: "white",
                  fontSize: 38,
                  fontWeight: 650,
                  textAlign: "center",
                  boxShadow: glow(time, start, TONES.navy.main),
                }}
              >
                {step}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Table({ scene }: Of<"table">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const columns = `repeat(${scene.head.length}, 1fr)`;
  return (
    <div data-fit="scene" style={{ ...fill, ...column(14) }}>
      <div style={{ display: "grid", gridTemplateColumns: columns, gap: 28, padding: "0 30px", color: MUTED, fontSize: 34, fontWeight: 650 }}>
        {scene.head.map((h) => (
          <div key={h}>{h}</div>
        ))}
      </div>
      {scene.rows.map((row, i) => {
        const start = cue(row.at, i + 1);
        return (
          <div
            key={row.cells[0]}
            style={{
              ...appear(rise(start)),
              display: "grid",
              gridTemplateColumns: columns,
              alignItems: "center",
              gap: 28,
              border: `2px solid ${LINE}`,
              borderRadius: 18,
              padding: "18px 28px",
              background: CARD,
              fontSize: 36,
              lineHeight: 1.15,
              boxShadow: glow(time, start, TONES.teal.main),
            }}
          >
            {row.cells.map((cell, k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 18, fontWeight: k === 1 ? 700 : 500, color: k === 1 ? TONES.teal.deep : INK }}>
                <Icon
                  name={["CircleAlert", "ArrowRight", "CircleCheck"][k]}
                  size={38}
                  color={TONES[(["red", "teal", "green"] as const)[k]].main}
                />
                {cell}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function Example({ scene }: Of<"example">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const tone = TONES[scene.example.tone ?? "navy"];
  const own = cue(scene.inovaare?.at, 6);
  return (
    <div data-fit="scene" style={{ ...fill, ...column(34) }}>
      <div style={{ display: "grid", gridTemplateColumns: "680px 1fr", gap: 44 }}>
        <div
          style={{
            ...appear(rise(cue(scene.example.at))),
            ...column(26),
            borderRadius: 30,
            padding: 48,
            background: tone.fill,
            color: "white",
          }}
        >
          {scene.example.icon && <Icon name={scene.example.icon} size={110} color="white" />}
          <div style={{ fontSize: 50, fontWeight: 700, lineHeight: 1.12 }}>{scene.example.title}</div>
          <div style={{ fontSize: 37, lineHeight: 1.3 }}>{scene.example.text}</div>
        </div>
        <div style={column(22)}>
          {scene.facts.map((item, i) => (
            <Row key={item.title} item={item} order={i + 2} />
          ))}
        </div>
      </div>
      {scene.inovaare && (
        <div
          style={{
            ...appear(rise(own)),
            display: "flex",
            alignItems: "center",
            gap: 28,
            borderRadius: 22,
            padding: "24px 32px",
            background: TONES.teal.soft,
            boxShadow: glow(time, own, TONES.teal.main),
          }}
        >
          <svg width={116} height={90} viewBox="-12 -12 116 90" style={{ flex: "none", borderRadius: 18, background: "white" }}>
            <path d="M6,62L32,12L52,50M38,62L60,8L86,62" fill="none" stroke="#d8232f" strokeWidth={11} strokeLinejoin="miter" />
          </svg>
          <div>
            <div style={{ fontSize: 38, fontWeight: 700 }}>{scene.inovaare.title}</div>
            <div style={{ color: INK, fontSize: 34, lineHeight: 1.25 }}>{scene.inovaare.text}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Counts down while the learner thinks. */
function Think({ from, to }: { from: number; to: number }) {
  const time = useTime();
  const on = ease(time, from, 250) * (1 - ease(time, to - 100, 250));
  const around = 2 * Math.PI * 42;
  return (
    <div style={{ position: "absolute", top: 44, right: 90, display: "flex", alignItems: "center", gap: 22, opacity: on, fontSize: 34, fontWeight: 650 }}>
      What do you think?
      <svg width={100} height={100} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={50} cy={50} r={42} fill="none" stroke={TRACK} strokeWidth={12} />
        <circle
          cx={50}
          cy={50}
          r={42}
          fill="none"
          stroke={TONES.teal.main}
          strokeWidth={12}
          strokeDasharray={`${around * (1 - Math.min(1, Math.max(0, (time - from) / (to - from))))} ${around}`}
        />
      </svg>
    </div>
  );
}

export function Question({ scene }: Of<"question">) {
  const { pause } = useContext(Video);
  const rise = useRise();
  const time = useTime();
  const [from, to] = pause!;
  const shown = ease(time, to, 700);
  return (
    <>
      <Think from={from} to={to} />
      <div data-fit="scene" style={{ ...fill, ...column(26) }}>
        <div style={{ ...appear(rise(150)), marginBottom: 18, fontSize: 58, fontWeight: 700, lineHeight: 1.15, textWrap: "balance" }}>
          {scene.question}
        </div>
        {scene.options.map((option, i) => {
          const tone = TONES[option.right ? "green" : "grey"];
          const right = option.right ? shown : 0;
          return (
            <div
              key={option.text}
              style={{
                ...appear(rise(700 + i * 250)),
                opacity: Math.min(1, rise(700 + i * 250) * 1.4) * (option.right ? 1 : 1 - 0.35 * shown),
                display: "flex",
                alignItems: "center",
                gap: 30,
                border: `4px solid ${mix(right, LINE, tone.main)}`,
                borderRadius: 24,
                padding: "26px 34px",
                background: mix(right, CARD, tone.soft),
                boxShadow: option.right ? glow(time, to, tone.main) : undefined,
              }}
            >
              <div
                style={{
                  display: "grid",
                  placeItems: "center",
                  flex: "none",
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  background: mix(right, TRACK, tone.fill),
                  fontSize: 36,
                  fontWeight: 700,
                }}
              >
                {shown > 0.5 ? (
                  <Icon name={option.right ? "Check" : "X"} size={44} color={option.right ? "white" : TONES.grey.main} />
                ) : (
                  "ABCD"[i]
                )}
              </div>
              <div>
                <div style={{ fontSize: 44, fontWeight: 650, lineHeight: 1.2 }}>{option.text}</div>
                {option.because && (
                  <div style={{ display: "grid", gridTemplateRows: `${shown}fr`, opacity: shown }}>
                    <div style={{ overflow: "hidden", color: option.right ? tone.deep : MUTED, fontSize: 35, lineHeight: 1.25 }}>
                      {option.because}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Match({ scene }: Of<"match">) {
  const { pause } = useContext(Video);
  const rise = useRise();
  const time = useTime();
  const [from, to] = pause!;
  const n = scene.pairs.length;
  const height = Math.min(132, 620 / n);
  const gap = 26;
  // The answers start in another order, and the lines show where each one belongs.
  const slot = (i: number) => (i + Math.ceil(n / 2)) % n;
  const card = (left: boolean): React.CSSProperties => ({
    position: "absolute",
    display: "grid",
    placeItems: "center",
    width: 690,
    height,
    border: `3px solid ${left ? LINE : TONES.teal.main}`,
    borderRadius: 22,
    background: left ? CARD : TONES.teal.soft,
    fontSize: 42,
    fontWeight: 650,
    textAlign: "center",
  });
  return (
    <>
      <Think from={from} to={to} />
      <div data-fit="scene" style={{ ...fill, top: 200 }}>
        <div style={{ ...appear(rise(150)), fontSize: 52, fontWeight: 700 }}>{scene.question}</div>
        <div style={{ position: "relative", marginTop: 50, height: n * (height + gap) }}>
          <svg width={1740} height={n * (height + gap)} style={{ position: "absolute", overflow: "visible" }}>
            {scene.pairs.map((pair, i) => {
              const drawn = ease(time, to + 300 + i * 900, 600);
              const y1 = i * (height + gap) + height / 2;
              const y2 = slot(i) * (height + gap) + height / 2;
              return (
                <path
                  key={pair[0]}
                  d={`M696,${y1}C870,${y1} 870,${y2} 1044,${y2}`}
                  fill="none"
                  stroke={TONES.green.main}
                  strokeWidth={7}
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - drawn}
                  opacity={drawn > 0 ? 1 : 0}
                />
              );
            })}
          </svg>
          {scene.pairs.map(([what, where], i) => (
            <div key={what}>
              <div style={{ ...card(true), ...appear(rise(600 + i * 200)), left: 0, top: i * (height + gap) }}>{what}</div>
              <div style={{ ...card(false), ...appear(rise(900 + slot(i) * 200)), left: 1050, top: slot(i) * (height + gap) }}>{where}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
