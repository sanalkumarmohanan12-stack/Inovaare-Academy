import { interpolate } from "remotion";
import { Card, Count, FAINT, INK, Icon, Layer, MUTED, Orb, Pic, TONES, Wire, at, ease, enter, glass, hash, lit, useCue, useRise, useTime } from "./kit";
import type { Chip, Scene, Tone } from "./scene";
import { WIDTH } from "./scene";

type Of<T extends Scene["type"]> = { scene: Extract<Scene, { type: T }> };

const LEFT = 120;
const RIGHT = WIDTH - 120;
const SPAN = RIGHT - LEFT;

/** Centres a child on a point. */
const centred = (x: number, y: number, width?: number): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  width,
  transform: "translate(-50%, -50%)",
});

/** Counts the first number in a text, such as "$46.84B", and keeps the rest. */
function CountText({ text, from }: { text: string; from: number }) {
  const time = useTime();
  const match = text.match(/\d[\d,]*(\.\d+)?/);
  if (!match) return <>{text}</>;
  const value = Number(match[0].replaceAll(",", ""));
  const decimals = match[1] ? match[1].length - 1 : 0;
  const shown = (value * ease(time, from, 1300)).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: match[0].includes(","),
  });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {text.slice(0, match.index)}
      {shown}
      {text.slice(match.index! + match[0].length)}
    </span>
  );
}

/** A slim line with an icon, for a remark at the bottom. */
function Banner({ item, y, order = 4 }: { item: Chip; y: number; order?: number }) {
  const cue = useCue()(item.at, order);
  const p = useRise()(cue);
  const time = useTime();
  const tone = item.tone ?? "amber";
  return (
    <div
      data-fit="banner"
      style={{
        ...centred(WIDTH / 2, y),
        ...enter(p, 0, 30),
        transform: `translate(-50%, -50%) translateY(${(1 - p) * 30}px)`,
        display: "flex",
        alignItems: "center",
        gap: 20,
        maxWidth: SPAN,
        padding: "16px 34px",
        borderRadius: 99,
        background: `rgba(${TONES[tone].glow},0.14)`,
        border: `2px solid ${TONES[tone].main}`,
        boxShadow: lit(time, cue, tone),
        whiteSpace: "nowrap",
      }}
    >
      {item.pic ? <Pic name={item.pic} size={54} still /> : item.icon && <Icon name={item.icon} size={40} color={TONES[tone].main} />}
      <span style={{ fontSize: 33, fontWeight: 700 }}>{item.title}</span>
      {item.text && <span style={{ fontSize: 29, color: MUTED }}>{item.text}</span>}
    </div>
  );
}

// ─── Orbit: a hub with what belongs to it around it ───────────────────────────────────────────────────────────────

export function Orbit({ scene }: Of<"orbit">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const stats = scene.stats ?? [];
  const cx = stats.length ? 1540 : 1248;
  const cy = 585;
  const rx = stats.length ? 660 : 880;
  const ry = 262;
  const n = scene.nodes.length;
  const hubAt = cue(scene.hub.at, 0);
  const hp = rise(hubAt);
  const width = n > 6 ? 340 : 390;
  const spots = scene.nodes.map((_, i) => {
    const a = ((-90 + 180 / n + (i * 360) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  const hubTone = scene.hub.tone ?? "blue";
  return (
    <>
      <Layer>
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          fill="none"
          stroke="rgba(150,200,255,0.22)"
          strokeWidth={3}
          strokeDasharray="6 18"
          strokeDashoffset={-time * 0.03}
          opacity={hp}
        />
        <ellipse cx={cx} cy={cy} rx={rx * 0.55} ry={ry * 0.55} fill="none" stroke="rgba(150,200,255,0.12)" strokeWidth={2} opacity={hp} />
        {scene.nodes.map((node, i) => (
          <Wire
            key={i}
            x1={cx}
            y1={cy}
            x2={spots[i][0]}
            y2={spots[i][1]}
            from={cue(node.at, i + 1)}
            tone={node.missing ? "amber" : node.tone ?? "teal"}
            dash={node.missing}
            flow={node.missing ? undefined : node.flow ?? "out"}
            bend={0.08}
          />
        ))}
      </Layer>
      <div style={{ ...centred(cx, cy - 20), ...enter(hp, 0, 0, 0.6), transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * hp})`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ position: "relative" }}>
          {[0, 1].map((k) => {
            const wave = ((time - hubAt) / 2200 + k / 2) % 1;
            return (
              <div
                key={k}
                style={{
                  position: "absolute",
                  inset: -wave * 90,
                  borderRadius: "50%",
                  border: `3px solid ${TONES[hubTone].main}`,
                  opacity: time > hubAt ? (1 - wave) * 0.5 : 0,
                }}
              />
            );
          })}
          <Orb icon={scene.hub.icon ?? "Building2"} pic={scene.hub.pic} tone={hubTone} size={176} spin={time * 0.03} />
        </div>
        <div data-fit="hub" style={{ marginTop: 22, padding: "10px 26px", borderRadius: 18, background: "rgba(10,26,64,0.95)", border: "1.5px solid rgba(255,255,255,0.15)", textAlign: "center", maxWidth: 520 }}>
          <div style={{ fontSize: 40, fontWeight: 760 }}>{scene.hub.title}</div>
          {scene.hub.text && <div style={{ fontSize: 26, color: MUTED }}>{scene.hub.text}</div>}
        </div>
      </div>
      {scene.nodes.map((node, i) => {
        const nodeAt = cue(node.at, i + 1);
        const blink = node.missing ? 0.6 + 0.4 * Math.sin(time / 180) : 1;
        return (
          <div key={i} style={{ ...centred(spots[i][0], spots[i][1], width), opacity: blink }}>
            <Card
              item={node.missing ? { ...node, icon: node.icon ?? "CircleHelp", tone: "amber" } : node}
              order={i + 1}
              size={31}
              orb={62}
              from={[(spots[i][0] - cx) * 0.25, (spots[i][1] - cy) * 0.25]}
              style={node.missing ? { borderStyle: "dashed", borderColor: TONES.amber.main } : undefined}
            />
            {nodeAt > 0 && null}
          </div>
        );
      })}
      {stats.map((stat, i) => {
        const from = cue(stat.at, i);
        const p = rise(from);
        const tone = stat.tone ?? "amber";
        return (
          <div key={i} style={{ ...at(LEFT, 300 + i * 270, { width: 560 }), ...enter(p, -60, 0) }}>
            <div
              style={{
                fontSize: 118,
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                background: `linear-gradient(180deg, #fff, ${TONES[tone].main})`,
                WebkitBackgroundClip: "text",
                color: "transparent",
              }}
            >
              <Count value={stat.value} decimals={stat.decimals} prefix={stat.prefix} suffix={stat.suffix} from={from} />
            </div>
            <div style={{ marginTop: 8, fontSize: 32, color: MUTED, lineHeight: 1.2 }}>{stat.label}</div>
          </div>
        );
      })}
    </>
  );
}

// ─── Journey: a path with stops, and someone travelling along it ──────────────────────────────────────────────────

/** A smooth line through points (Catmull-Rom). */
function smooth(points: number[][]) {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function Journey({ scene }: Of<"journey">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.stops.length;
  const branches = scene.branches ?? [];
  const baseY = branches.length ? 600 : 590;
  const gap = (SPAN - 280) / (n - 1);
  const spots = scene.stops.map((_, i) => [LEFT + 140 + i * gap, baseY + (i % 2 ? 40 : -40)]);
  const cues = scene.stops.map((s, i) => cue(s.at, i));
  const reached = cues.reduce((sum, c, i) => Math.max(sum, i === 0 ? ease(time, c - 400, 400) * 0.0001 : (i - 1 + ease(time, c - 650, 650))), 0);
  const length = gap * (n - 1) * 1.04;
  const drawn = reached / (n - 1);
  const k = Math.min(n - 2, Math.floor(reached));
  const f = reached - k;
  const tx = spots[k][0] + (spots[k + 1][0] - spots[k][0]) * f;
  const ty = spots[k][1] + (spots[k + 1][1] - spots[k][1]) * f;
  const width = Math.min(400, gap - 34);
  const above = (i: number) => branches.length > 0 || i % 2 === 0;
  return (
    <>
      <Layer>
        <path d={smooth(spots)} fill="none" stroke="rgba(150,200,255,0.16)" strokeWidth={18} strokeLinecap="round" />
        <path d={smooth(spots)} fill="none" stroke="url(#road)" strokeWidth={8} strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - drawn)} />
        <defs>
          <linearGradient id="road" x1="0" x2="1">
            <stop offset="0" stopColor={TONES.blue.main} />
            <stop offset="1" stopColor={TONES.teal.main} />
          </linearGradient>
        </defs>
        {branches.map((b, i) => (
          <Wire key={i} x1={spots[b.from][0]} y1={spots[b.from][1]} x2={spots[b.from][0]} y2={790} from={cue(b.at, n + i)} tone={b.tone ?? "amber"} dash />
        ))}
        {spots.map(([x, y], i) => {
          const p = rise(cues[i]);
          const wave = ((time - cues[i]) / 1600) % 1;
          return (
            <g key={i} opacity={Math.min(1, p * 1.5)}>
              {time > cues[i] && <circle cx={x} cy={y} r={20 + wave * 40} fill="none" stroke={TONES[scene.stops[i].tone ?? "teal"].main} strokeWidth={3} opacity={1 - wave} />}
              <circle cx={x} cy={y} r={20 * p} fill={TONES[scene.stops[i].tone ?? "teal"].main} />
              <circle cx={x} cy={y} r={8 * p} fill="white" />
              <line x1={x} y1={above(i) ? y - 24 : y + 24} x2={x} y2={above(i) ? y - 64 : y + 64} stroke="rgba(255,255,255,0.35)" strokeWidth={3} strokeDasharray="4 6" />
            </g>
          );
        })}
      </Layer>
      {scene.stops.map((stop, i) => (
        <div key={i} style={{ position: "absolute", left: spots[i][0], top: spots[i][1] + (above(i) ? -66 : 66), width, transform: `translate(-50%, ${above(i) ? "-100%" : "0"})` }}>
          <Card item={stop} order={i} vertical size={30} orb={58} from={[0, above(i) ? -30 : 30]} />
        </div>
      ))}
      {branches.map((b, i) => (
        <div key={i} style={{ position: "absolute", left: spots[b.from][0], top: 790, width: 430, transform: "translate(-50%, 0)" }}>
          <Card item={{ ...b, tone: b.tone ?? "amber" }} order={n + i} size={28} orb={50} />
        </div>
      ))}
      {scene.traveller && time > cues[0] && (
        <div style={{ ...centred(tx, ty), display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ boxShadow: `0 0 50px rgba(${TONES.amber.glow},0.8)`, borderRadius: "50%" }}>
            <Orb icon={scene.traveller.icon} tone="amber" size={64} spin={time * 0.1} />
          </div>
        </div>
      )}
    </>
  );
}

// ─── Chain: one thing leads to the next ────────────────────────────────────────────────────────────────────────────

export function Chain({ scene }: Of<"chain">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.links.length;
  const gap = 64;
  const w = (SPAN - gap * (n - 1)) / n;
  const roomy = !scene.loop && !scene.escalate;
  const top = roomy ? 300 : 290;
  const h = roomy ? 480 : 310;
  const cx = (i: number) => LEFT + i * (w + gap) + w / 2;
  const lastAt = Math.max(...scene.links.map((l, i) => cue(l.at, i)));
  const sweep = time > lastAt + 600 ? (((time - lastAt - 600) / 2600) % 1) : -1;
  const loop = scene.loop;
  const loopAt = loop ? cue(loop.at, n) : 0;
  return (
    <>
      <Layer>
        {scene.links.slice(1).map((l, i) => {
          const from = cue(l.at, i + 1);
          const p = ease(time, from - 300, 400);
          const x = LEFT + (i + 1) * (w + gap) - gap / 2;
          return (
            <g key={i} opacity={p} transform={`translate(${x}, ${top + h / 2})`}>
              {[0, 1, 2].map((k) => {
                const glow = 0.25 + 0.75 * Math.max(0, Math.sin(time / 260 - k * 0.9 + i));
                return <path key={k} d={`M ${-18 + k * 13} -16 L ${-6 + k * 13} 0 L ${-18 + k * 13} 16`} fill="none" stroke={TONES.teal.main} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={glow} />;
              })}
            </g>
          );
        })}
        {loop && (() => {
          const x1 = cx(loop.from);
          const x2 = cx(loop.to);
          const y = top + h + 10;
          const depth = 150;
          const d = `M ${x1} ${y} C ${x1} ${y + depth}, ${x2} ${y + depth}, ${x2} ${y + 12}`;
          const len = Math.abs(x1 - x2) * 1.4 + depth * 2;
          const p = ease(time, loopAt, 900);
          return (
            <g>
              <path d={d} fill="none" stroke={TONES.amber.main} strokeWidth={5} strokeDasharray={`${len * p} ${len}`} strokeLinecap="round" />
              {p >= 1 && <path d={`M ${x2 - 14} ${y + 34} L ${x2} ${y + 10} L ${x2 + 14} ${y + 34}`} fill="none" stroke={TONES.amber.main} strokeWidth={5} strokeLinecap="round" />}
            </g>
          );
        })()}
        {scene.escalate && (
          <Wire x1={cx(scene.escalate.from)} y1={top + h} x2={cx(scene.escalate.from)} y2={top + h + 120} from={cue(scene.escalate.at, n + 1)} tone="rose" dash />
        )}
      </Layer>
      {scene.links.map((link, i) => {
        const glowing = sweep >= 0 && Math.abs(sweep * (n + 1) - 0.5 - i) < 0.6;
        return (
          <div key={i} style={at(LEFT + i * (w + gap), top, { width: w, height: h })}>
            <Card
              item={link}
              order={i}
              vertical
              size={roomy ? (n > 6 ? 31 : 35) : n > 6 ? 27 : 31}
              orb={roomy ? (n > 6 ? 76 : 88) : n > 6 ? 54 : 64}
              from={[-40, 0]}
              style={{ height: h, boxSizing: "border-box", justifyContent: roomy ? "center" : undefined, ...(glowing ? { borderColor: "rgba(255,255,255,0.6)" } : {}) }}
            />
            <div
              style={{
                position: "absolute",
                left: 18,
                top: -24,
                padding: "2px 14px",
                borderRadius: 99,
                background: TONES[link.tone ?? "teal"].deep,
                fontSize: 22,
                fontWeight: 800,
                opacity: rise(cue(link.at, i)),
              }}
            >
              {String(i + 1).padStart(2, "0")}
            </div>
          </div>
        );
      })}
      {loop && (
        <div
          style={{
            ...centred((cx(loop.from) + cx(loop.to)) / 2, top + h + 125),
            opacity: ease(time, loopAt + 500, 400),
            padding: "8px 22px",
            borderRadius: 99,
            background: "rgba(8,20,52,0.9)",
            border: `2px solid ${TONES.amber.main}`,
            color: TONES.amber.main,
            fontSize: 27,
            fontWeight: 700,
            whiteSpace: "nowrap",
          }}
        >
          {loop.label}
        </div>
      )}
      {scene.escalate && (
        <div style={{ ...at(cx(scene.escalate.from), top + h + 120, { width: 560 }), transform: "translateX(-50%)" }}>
          <Card item={{ ...scene.escalate, tone: "rose" }} order={n + 1} size={28} orb={52} />
        </div>
      )}
    </>
  );
}

// ─── Stack: layers built on each other, drawn in 3D ───────────────────────────────────────────────────────────────

export function Stack({ scene }: Of<"stack">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.layers.length;
  const cx = 640;
  const hw = 400;
  const hh = 105;
  const th = 42;
  const spacing = Math.min(130, 470 / Math.max(1, n - 1));
  const base = 760;
  return (
    <>
      <Layer>
        {scene.layers.map((layer, i) => {
          const from = cue(layer.at, i);
          const p = rise(from, 90);
          const cy = base - i * spacing - (1 - p) * 260;
          const t = TONES[layer.tone ?? "blue"];
          const top = `${cx},${cy - hh} ${cx + hw},${cy} ${cx},${cy + hh} ${cx - hw},${cy}`;
          const left = `${cx - hw},${cy} ${cx},${cy + hh} ${cx},${cy + hh + th} ${cx - hw},${cy + th}`;
          const right = `${cx + hw},${cy} ${cx},${cy + hh} ${cx},${cy + hh + th} ${cx + hw},${cy + th}`;
          const shine = ease(time, from, 300) * (1 - ease(time, from + 1500, 800));
          const lineY = base - i * spacing;
          const lp = ease(time, from + 300, 500);
          return (
            <g key={i} opacity={Math.min(1, p * 1.6)}>
              <polygon points={left} fill={t.deep} opacity={0.9} />
              <polygon points={right} fill={t.deep} opacity={0.65} />
              <polygon points={top} fill={`rgba(${t.glow},${0.35 + shine * 0.35})`} stroke={t.main} strokeWidth={3} />
              <line x1={cx + hw} y1={lineY} x2={cx + hw + (1250 - cx - hw) * lp} y2={lineY} stroke={t.main} strokeWidth={3} strokeDasharray="6 8" opacity={0.8} />
            </g>
          );
        })}
      </Layer>
      {scene.layers.map((layer, i) => {
        const from = cue(layer.at, i);
        const p = rise(from, 90);
        const cy = base - i * spacing - (1 - p) * 260;
        return (
          <div key={`i${i}`} style={{ ...centred(cx, cy), opacity: Math.min(1, p * 1.6) }}>
            <Icon name={layer.icon ?? "Layers"} size={56} color="white" />
          </div>
        );
      })}
      {scene.layers.map((layer, i) => (
        <div key={i} style={{ position: "absolute", left: 1250, top: base - i * spacing, width: RIGHT - 1250, transform: "translateY(-50%)" }}>
          <Card
            item={{ ...layer, icon: undefined }}
            order={i}
            size={33}
            from={[60, 0]}
            style={{ padding: "16px 28px", justifyContent: "space-between" }}
          />
          {layer.note && (
            <div
              style={{
                position: "absolute",
                right: 22,
                top: "50%",
                transform: "translateY(-50%)",
                padding: "6px 18px",
                borderRadius: 99,
                border: `2px solid ${TONES[layer.tone ?? "blue"].main}`,
                color: TONES[layer.tone ?? "blue"].main,
                fontSize: 23,
                fontWeight: 700,
                opacity: ease(time, cue(layer.at, i) + 500, 400),
              }}
            >
              {layer.note}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

// ─── Stairs: levels that go up, with a marker climbing ────────────────────────────────────────────────────────────

export function Stairs({ scene }: Of<"stairs">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.steps.length;
  const gap = 26;
  const w = (SPAN - gap * (n - 1)) / n;
  const bottom = 890;
  const rise1 = (n > 3 ? 360 : 300) / n;
  const tops = scene.steps.map((_, i) => bottom - (i + 1) * rise1 - 40);
  const cues = scene.steps.map((s, i) => cue(s.at, i));
  const reached = cues.reduce((r, c, i) => Math.max(r, i + ease(time, c, 700) - 1), -1);
  const k = Math.max(0, Math.min(n - 1, Math.floor(reached)));
  const f = Math.max(0, reached - k);
  const mx = LEFT + k * (w + gap) + w / 2 + (k < n - 1 ? (w + gap) * f : 0);
  const my = tops[k] + (k < n - 1 ? (tops[k + 1] - tops[k]) * f : 0) - 40 - Math.sin(Math.PI * f) * 60;
  return (
    <>
      {scene.steps.map((step, i) => {
        const p = rise(cues[i], 90);
        const t = TONES[step.tone ?? "teal"];
        const x = LEFT + i * (w + gap);
        return (
          <div key={i}>
            <div
              style={{
                ...at(x, tops[i], { width: w, height: bottom - tops[i] }),
                transformOrigin: "50% 100%",
                transform: `scaleY(${p})`,
                borderRadius: "18px 18px 6px 6px",
                background: `linear-gradient(180deg, rgba(${t.glow},0.5), rgba(${t.glow},0.08))`,
                borderTop: `6px solid ${t.main}`,
                boxShadow: `0 -10px 50px rgba(${t.glow},0.25)`,
                display: "grid",
                placeItems: "center",
              }}
            >
              <div style={{ fontSize: 70, fontWeight: 800, color: "rgba(255,255,255,0.85)" }}>{String(i + 1).padStart(2, "0")}</div>
            </div>
            <div style={{ position: "absolute", left: x, top: tops[i] - 24, width: w, transform: "translateY(-100%)" }}>
              <Card item={step} order={i} vertical size={n > 4 ? 28 : 32} orb={n > 4 ? 50 : 60} style={{ padding: "20px 24px" }} />
            </div>
          </div>
        );
      })}
      {reached >= 0 && (
        <div style={{ ...centred(mx, my + 20) }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "white", boxShadow: `0 0 40px 12px rgba(${TONES.amber.glow},0.8)` }} />
        </div>
      )}
      {scene.label && (
        <div style={{ ...at(RIGHT - 600, 230, { width: 600, textAlign: "right" }), color: MUTED, fontSize: 26, fontStyle: "italic", opacity: ease(time, 800, 600) }}>
          {scene.label}
        </div>
      )}
    </>
  );
}

// ─── Split: two sides, turned towards each other ──────────────────────────────────────────────────────────────────

export function Split({ scene }: Of<"split">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const w = 1010;
  const top = 250;
  const h = scene.verdict ? 520 : 610;
  const panel = (side: typeof scene.left, x: number, turn: number, order: number) => {
    const from = cue(side.at, order);
    const p = rise(from, 80);
    const t = TONES[side.tone];
    return (
      <div
        style={{
          ...at(x, top, { width: w, height: h }),
          ...glass(side.tone),
          boxShadow: lit(time, from, side.tone),
          opacity: Math.min(1, p * 1.5),
          transform: `perspective(2400px) rotateY(${turn * (1 - p * 0.75)}deg) translateX(${(1 - p) * -turn * 12}px)`,
          padding: "28px 36px",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <Orb icon={side.icon} pic={side.pic} tone={side.tone} size={76} spin={time * 0.03} />
          <div style={{ fontSize: 46, fontWeight: 780, color: t.main }}>{side.title}</div>
        </div>
        <div data-fit="panel" style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14, height: h - 160 }}>
          {side.items.map((item, i) => {
            const c = cue(item.at, order + i + 1);
            const q = rise(c);
            return (
              <div key={i} style={{ ...enter(q, turn * -3, 0), display: "flex", alignItems: "center", gap: 20, padding: "12px 18px", borderRadius: 16, background: "rgba(255,255,255,0.05)", boxShadow: lit(time, c, item.tone ?? side.tone) }}>
                {item.icon && <Icon name={item.icon} size={42} color={TONES[item.tone ?? side.tone].main} />}
                <div>
                  <div style={{ fontSize: 31, fontWeight: 700 }}>{item.title}</div>
                  {item.text && <div style={{ fontSize: 24, color: MUTED }}>{item.text}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  const mid = rise(cue(scene.right.at, 4));
  return (
    <>
      {panel(scene.left, LEFT, 9, 0)}
      {panel(scene.right, RIGHT - w, -9, 5)}
      <div style={{ ...centred(WIDTH / 2, top + h / 2), opacity: mid, transform: `translate(-50%, -50%) scale(${0.5 + 0.5 * mid}) rotate(${(1 - mid) * -90}deg)` }}>
        <div style={{ width: 120, height: 120, borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(8,20,52,0.95)", border: `3px solid ${TONES.teal.main}`, boxShadow: `0 0 50px rgba(${TONES.teal.glow},0.5)` }}>
          <Icon name="ArrowLeftRight" size={56} color={TONES.teal.main} />
        </div>
      </div>
      {scene.verdict && <Banner item={scene.verdict} y={top + h + 70} order={10} />}
    </>
  );
}

// ─── Venn: circles that overlap ───────────────────────────────────────────────────────────────────────────────────

export function Venn({ scene }: Of<"venn">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const three = scene.sets.length === 3;
  const r = three ? 205 : 275;
  const centres = three
    ? [[560, 465], [880, 465], [720, 695]]
    : [[540, 590], [900, 590]];
  const labelAt = three
    ? [[480, 400], [960, 400], [720, 790]]
    : [[430, 590], [1010, 590]];
  const oAt = cue(scene.overlap.at, 3);
  const op = rise(oAt);
  const ot = TONES[scene.overlap.tone ?? "rose"];
  const ox = three ? 720 : 720;
  const oy = three ? 545 : 590;
  const side = scene.side;
  const columns = side.length > 4 ? 2 : 1;
  const colW = columns === 2 ? 480 : 820;
  return (
    <>
      <Layer>
        <defs>
          <clipPath id="first">
            <circle cx={centres[0][0]} cy={centres[0][1]} r={r} />
          </clipPath>
        </defs>
        {scene.sets.map((set, i) => {
          const p = rise(cue(set.at, i), 70);
          const t = TONES[set.tone ?? (["blue", "teal", "violet"] as Tone[])[i]];
          return (
            <g key={i} opacity={Math.min(1, p * 1.5)} style={{ mixBlendMode: "screen" }}>
              <circle cx={centres[i][0]} cy={centres[i][1]} r={r * (0.6 + 0.4 * p)} fill={`rgba(${t.glow},0.2)`} stroke={t.main} strokeWidth={4} />
              <circle cx={centres[i][0]} cy={centres[i][1]} r={r * (0.6 + 0.4 * p) + 14} fill="none" stroke={t.main} strokeWidth={2} strokeDasharray="4 14" strokeDashoffset={time * 0.02 * (i % 2 ? 1 : -1)} opacity={0.5} />
            </g>
          );
        })}
        {!three && (
          <circle clipPath="url(#first)" cx={centres[1][0]} cy={centres[1][1]} r={r} fill={`rgba(${ot.glow},${0.5 * op + 0.15 * op * Math.sin(time / 300)})`} />
        )}
        {three && (
          <circle cx={ox} cy={oy} r={92 * op} fill={`rgba(${ot.glow},0.3)`} stroke={ot.main} strokeWidth={4} strokeDasharray="10 8" />
        )}
      </Layer>
      {scene.sets.map((set, i) => {
        const p = rise(cue(set.at, i));
        return (
          <div key={i} data-fit="set" style={{ ...centred(labelAt[i][0], labelAt[i][1], three ? 270 : 300), opacity: p, textAlign: "center" }}>
            {set.pic ? <div style={{ display: "flex", justifyContent: "center" }}><Pic name={set.pic} size={three ? 96 : 120} /></div> : set.icon && <div style={{ display: "flex", justifyContent: "center" }}><Icon name={set.icon} size={46} color={TONES[set.tone ?? (["blue", "teal", "violet"] as Tone[])[i]].main} /></div>}
            <div style={{ fontSize: three ? 30 : 36, fontWeight: 760 }}>{set.title}</div>
            {set.text && <div style={{ fontSize: 23, color: MUTED, lineHeight: 1.2 }}>{set.text}</div>}
          </div>
        );
      })}
      <div
        style={{
          ...centred(ox, oy),
          opacity: op,
          transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * op})`,
          padding: "10px 22px",
          borderRadius: 99,
          background: ot.deep,
          boxShadow: `0 0 40px rgba(${ot.glow},0.6)`,
          fontSize: 28,
          fontWeight: 760,
          whiteSpace: "nowrap",
        }}
      >
        {scene.overlap.title}
      </div>
      {scene.overlap.text && (
        <div style={{ ...centred(three ? 720 : 720, three ? 935 : 905, 700), opacity: ease(time, oAt + 400, 500), textAlign: "center", color: ot.main, fontSize: 27, fontWeight: 600 }}>
          {scene.overlap.text}
        </div>
      )}
      <div style={{ ...at(RIGHT - (columns * colW + (columns - 1) * 24), 255), display: "grid", gridTemplateColumns: `repeat(${columns}, ${colW}px)`, gap: 22 }}>
        {side.map((item, i) => (
          <Card key={i} item={item} order={i + 4} size={columns === 2 ? 28 : 31} orb={columns === 2 ? 52 : 60} from={[60, 0]} />
        ))}
      </div>
    </>
  );
}

// ─── Bars: amounts side by side ────────────────────────────────────────────────────────────────────────────────────

export function Bars({ scene }: Of<"bars">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const max = Math.max(...scene.bars.map((b) => b.value));
  const rowH = 82;
  const track = [660, 1880];
  let y = 252;
  return (
    <>
      {scene.bars.map((bar, i) => {
        if (bar.apart) y += 34;
        const top = y;
        y += rowH + 10;
        const from = cue(bar.at, i);
        const p = rise(from);
        const grow = ease(time, from, 1300);
        const t = TONES[bar.tone ?? "teal"];
        const length = ((track[1] - track[0]) * bar.value) / max;
        return (
          <div key={i} style={{ ...at(LEFT, top, { width: SPAN, height: rowH }), opacity: Math.min(1, p * 1.5) }}>
            <div data-fit="label" style={{ ...at(0, 0, { width: 520, height: rowH }), display: "flex", alignItems: "center", fontSize: 34, fontWeight: 700 }}>
              {bar.label}
            </div>
            <div style={{ ...at(track[0] - LEFT, 16, { width: track[1] - track[0], height: rowH - 32 }), borderRadius: 14, background: bar.apart ? "transparent" : "rgba(255,255,255,0.06)", border: bar.apart ? "2px dashed rgba(255,255,255,0.25)" : undefined }} />
            <div
              style={{
                ...at(track[0] - LEFT, 16, { width: Math.max(8, length * grow), height: rowH - 32 }),
                borderRadius: 14,
                background: `linear-gradient(90deg, ${t.deep}, ${t.main})`,
                boxShadow: `0 0 30px rgba(${t.glow},0.45)`,
              }}
            >
              <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 60, borderRadius: 14, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45))", opacity: 1 - grow * 0.6 }} />
            </div>
            <div style={{ ...at(track[0] - LEFT + Math.max(8, length * grow) + 22, 0, { height: rowH }), display: "flex", alignItems: "center", fontSize: 36, fontWeight: 800, whiteSpace: "nowrap" }}>
              <CountText text={bar.display} from={from} />
            </div>
            {bar.rate && (
              <div style={{ ...at(SPAN - 270, 14, { width: 270, height: rowH - 28 }), display: "grid", placeItems: "center", borderRadius: 99, border: `2px solid ${t.main}`, color: t.main, fontSize: 28, fontWeight: 760, opacity: ease(time, from + 700, 400) }}>
                {bar.rate}
              </div>
            )}
          </div>
        );
      })}
      <Banner item={scene.note} y={882} order={scene.bars.length} />
    </>
  );
}

// ─── Grid of 100: a share made visible ────────────────────────────────────────────────────────────────────────────

export function Grid100({ scene }: Of<"grid100">) {
  const cue = useCue();
  const time = useTime();
  const from = cue(scene.markAt);
  const cell = 54;
  const gap = 8;
  const x0 = 170;
  const y0 = 262;
  const marked = new Set(
    Array.from({ length: 100 }, (_, i) => i)
      .sort((a, b) => hash(a + 7) - hash(b + 7))
      .slice(0, scene.marked),
  );
  let order = 0;
  return (
    <>
      {Array.from({ length: 100 }, (_, i) => {
        const r = Math.floor(i / 10);
        const c = i % 10;
        const show = ease(time, 300 + (r + c) * 35, 300);
        const on = marked.has(i) ? ease(time, from + order++ * 70, 300) : 0;
        return (
          <div
            key={i}
            style={{
              ...at(x0 + c * (cell + gap), y0 + r * (cell + gap), { width: cell, height: cell }),
              display: "grid",
              placeItems: "center",
              borderRadius: 14,
              opacity: show,
              transform: `scale(${0.6 + 0.4 * show + on * 0.12})`,
              background: on ? `rgba(${TONES.teal.glow},${0.25 + on * 0.6})` : "rgba(255,255,255,0.07)",
              boxShadow: on ? `0 0 ${24 * on}px rgba(${TONES.teal.glow},0.7)` : undefined,
            }}
          >
            <Icon name="FileText" size={28} color={on ? "white" : "rgba(255,255,255,0.35)"} />
          </div>
        );
      })}
      <div style={{ ...at(880, 330, { width: 640 }), opacity: ease(time, from, 500) }}>
        <div style={{ fontSize: 220, fontWeight: 820, lineHeight: 0.9, background: `linear-gradient(180deg, #fff, ${TONES.teal.main})`, WebkitBackgroundClip: "text", color: "transparent" }}>
          <Count value={scene.marked} suffix="%" from={from} />
        </div>
        <div data-fit="label" style={{ marginTop: 26, fontSize: 34, lineHeight: 1.25, color: INK }}>{scene.label}</div>
      </div>
      <div style={{ ...at(1600, 262, { width: RIGHT - 1600 }), display: "flex", flexDirection: "column", gap: 22 }}>
        {scene.facts.map((f, i) => (
          <Card key={i} item={f} order={i + 1} size={30} orb={56} from={[60, 0]} />
        ))}
      </div>
    </>
  );
}

// ─── Sample: a whole population, checked, and a sample taken from it ──────────────────────────────────────────────

export function Sample({ scene }: Of<"sample">) {
  const cue = useCue();
  const time = useTime();
  const rise = useRise();
  const uAt = cue(scene.universeAt);
  const sAt = cue(scene.sampleAt);
  const cols = 40;
  const rows = 25;
  const x0 = 150;
  const y0 = 330;
  const step = 20;
  const chosen = Array.from({ length: rows * cols }, (_, i) => i).sort((a, b) => hash(a + 3) - hash(b + 3)).slice(0, scene.sample);
  const chosenSet = new Set(chosen);
  const trayX = 1580;
  const trayY = 330;
  return (
    <>
      <div style={{ ...at(x0, 258), fontSize: 32, fontWeight: 760, opacity: ease(time, uAt, 400) }}>{scene.universe}</div>
      {Array.from({ length: rows * cols }, (_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const on = ease(time, uAt + (c * 18 + r * 10), 260);
        const pick = chosenSet.has(i) ? ease(time, sAt + chosen.indexOf(i) * 50, 300) : 0;
        return (
          <div
            key={i}
            style={{
              ...at(x0 + c * step, y0 + r * step, { width: 11, height: 11 }),
              borderRadius: 3,
              opacity: on * (pick ? 1 : 0.75),
              background: pick ? TONES.amber.main : `rgba(${TONES.blue.glow},0.7)`,
              boxShadow: pick ? `0 0 12px ${TONES.amber.main}` : undefined,
            }}
          />
        );
      })}
      <div style={{ ...at(990, 300, { width: 470 }), display: "flex", flexDirection: "column", gap: 18 }}>
        {scene.gates.map((g, i) => (
          <Card key={i} item={{ ...g, icon: g.icon ?? "ShieldCheck" }} order={i + 1} size={27} orb={48} from={[-40, 0]} style={{ padding: "14px 20px" }} />
        ))}
      </div>
      <div style={{ ...at(trayX, 258), fontSize: 32, fontWeight: 760, color: TONES.amber.main, opacity: ease(time, sAt, 400) }}>
        Sample: {scene.sample} records
      </div>
      {chosen.map((index, k) => {
        const p = rise(sAt + 300 + k * 60, 70);
        const sx = x0 + (index % cols) * step;
        const sy = y0 + Math.floor(index / cols) * step;
        const tx = trayX + (k % 10) * 76;
        const ty = trayY + 10 + Math.floor(k / 10) * 64;
        const x = interpolate(p, [0, 1], [sx, tx]);
        const y = interpolate(p, [0, 1], [sy, ty]) - Math.sin(Math.PI * Math.min(1, p)) * 120;
        return (
          <div
            key={k}
            style={{
              ...at(x, y, { width: 11 + 37 * Math.min(1, p), height: 11 + 33 * Math.min(1, p) }),
              borderRadius: 8,
              opacity: time > sAt + 300 + k * 60 ? 1 : 0,
              background: `linear-gradient(160deg, ${TONES.amber.main}, ${TONES.amber.deep})`,
              boxShadow: `0 0 16px rgba(${TONES.amber.glow},0.6)`,
            }}
          />
        );
      })}
      <div style={{ ...at(trayX, 560, { width: RIGHT - trayX }), display: "flex", flexDirection: "column", gap: 16 }}>
        {scene.facts.map((f, i) => (
          <Card key={i} item={f} order={i + 6} size={27} orb={48} from={[60, 0]} style={{ padding: "14px 22px" }} />
        ))}
      </div>
    </>
  );
}

// ─── Formula: a calculation, step by step ─────────────────────────────────────────────────────────────────────────

export function Formula({ scene }: Of<"formula">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const rowH = 150;
  const gap = 34;
  const apart = scene.apart;
  const topOf = (i: number) => 262 + i * (rowH + gap) + (apart && i > apart.after ? 56 : 0);
  return (
    <>
      {scene.rows.map((row, i) => {
        const from = cue(row.at, i);
        const t = TONES[row.tone ?? "teal"];
        const top = topOf(i);
        const resultAt = row.resultAt ? cue(row.resultAt) : from + row.parts.length * 280 + 200;
        const rp = rise(resultAt);
        return (
          <div key={i} style={{ ...at(LEFT, top, { width: SPAN, height: rowH }), ...glass(row.tone ?? "teal"), boxShadow: lit(time, resultAt, row.tone ?? "teal"), opacity: ease(time, from - 200, 400), display: "flex", alignItems: "center", padding: "0 44px", gap: 30, boxSizing: "border-box" }}>
            {row.parts.map((part, k) => {
              const p = rise(from + k * 280);
              const sign = /^[×÷=+−-]$/.test(part);
              return (
                <div key={k} style={{ ...enter(p, 0, 30, 0.7), fontSize: sign ? 64 : 50, fontWeight: sign ? 400 : 760, color: sign ? MUTED : INK, whiteSpace: "nowrap" }}>
                  {part}
                </div>
              );
            })}
            <div style={{ ...enter(rp, 0, 0, 0.6), fontSize: 64, color: MUTED }}>=</div>
            <div style={{ ...enter(rp, 40, 0, 0.6), marginLeft: "auto", fontSize: 76, fontWeight: 820, color: t.main, textShadow: `0 0 30px rgba(${t.glow},0.6)`, whiteSpace: "nowrap" }}>
              <CountText text={row.result} from={resultAt} />
            </div>
          </div>
        );
      })}
      {apart && (
        <div style={{ ...centred(WIDTH / 2, topOf(apart.after) + rowH + (gap + 56) / 2), opacity: ease(time, cue(apart.at, 3), 400), display: "flex", alignItems: "center", gap: 18, color: TONES.amber.main, fontSize: 30, fontWeight: 700, whiteSpace: "nowrap" }}>
          <div style={{ width: 300, height: 2, background: TONES.amber.main, opacity: 0.6 }} />
          {apart.icon && <Icon name={apart.icon} size={38} color={TONES.amber.main} />}
          {apart.title}
          <div style={{ width: 300, height: 2, background: TONES.amber.main, opacity: 0.6 }} />
        </div>
      )}
      {scene.note && <Banner item={scene.note} y={topOf(scene.rows.length - 1) + rowH + 50} order={5} />}
    </>
  );
}

// ─── Heat: a risk matrix, and a delegate moving on it ─────────────────────────────────────────────────────────────

export function Heat({ scene }: Of<"heat">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const cell = 112;
  const gap = 8;
  const x0 = 300;
  const y0 = 262;
  const centre = ([l, i]: [number, number]) => [x0 + (l - 1) * (cell + gap) + cell / 2, y0 + (5 - i) * (cell + gap) + cell / 2];
  const fAt = cue(scene.fromAt);
  const tAt = cue(scene.toAt);
  const [fx, fy] = centre(scene.from);
  const [tx, ty] = centre(scene.to);
  const move = ease(time, tAt, 1300);
  const mx = fx + (tx - fx) * move;
  const my = fy + (ty - fy) * move;
  return (
    <>
      {Array.from({ length: 25 }, (_, k) => {
        const l = (k % 5) + 1;
        const i = 5 - Math.floor(k / 5);
        const score = l * i;
        const tone: Tone = score <= 5 ? "green" : score <= 12 ? "amber" : "rose";
        const show = ease(time, 300 + (l + (5 - i)) * 60, 350);
        return (
          <div
            key={k}
            style={{
              ...at(x0 + (l - 1) * (cell + gap), y0 + (5 - i) * (cell + gap), { width: cell, height: cell }),
              borderRadius: 16,
              opacity: show,
              transform: `scale(${0.7 + 0.3 * show})`,
              background: `rgba(${TONES[tone].glow},${0.16 + score / 70})`,
              display: "grid",
              placeItems: "center",
              color: "rgba(255,255,255,0.55)",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            {score}
          </div>
        );
      })}
      <div style={{ ...at(x0, y0 + 5 * (cell + gap) + 6, { width: 5 * (cell + gap) }), textAlign: "center", color: MUTED, fontSize: 27, fontWeight: 700, letterSpacing: "0.1em" }}>LIKELIHOOD →</div>
      <div style={{ ...at(x0 - 70, y0 + (5 * (cell + gap)) / 2), transform: "translate(-50%, -50%) rotate(-90deg)", color: MUTED, fontSize: 27, fontWeight: 700, letterSpacing: "0.1em", whiteSpace: "nowrap" }}>IMPACT →</div>
      <Layer>
        {time > tAt && <line x1={fx} y1={fy} x2={mx} y2={my} stroke="white" strokeWidth={4} strokeDasharray="8 10" opacity={0.7} />}
      </Layer>
      {time > fAt && (
        <div style={{ ...centred(fx, fy), opacity: move > 0 ? 0.55 : rise(fAt), fontSize: 22, fontWeight: 800 }}>
          <div style={{ width: 100, height: 100, borderRadius: "50%", border: `5px solid ${TONES.rose.main}` }} />
          <div style={{ position: "absolute", left: "50%", top: -44, transform: "translateX(-50%)", padding: "4px 16px", borderRadius: 99, background: TONES.rose.deep, fontSize: 24, whiteSpace: "nowrap" }}>Inherent</div>
        </div>
      )}
      {time > fAt && (
        <div style={{ ...centred(mx, my), transform: `translate(-50%, -50%) scale(${rise(fAt)})` }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "white", boxShadow: `0 0 40px 10px rgba(${(move > 0.5 ? TONES.amber : TONES.rose).glow},0.8)` }} />
        </div>
      )}
      {move > 0.95 && (
        <div style={{ ...centred(tx, ty + 74), opacity: ease(time, tAt + 1300, 400), padding: "4px 16px", borderRadius: 99, background: TONES.amber.deep, fontSize: 24, fontWeight: 800 }}>Residual</div>
      )}
      <div style={{ ...at(1120, 262, { width: RIGHT - 1120 }), display: "flex", flexDirection: "column", gap: 22 }}>
        {scene.facts.map((f, i) => (
          <Card key={i} item={f} order={i + 1} size={30} orb={56} from={[60, 0]} />
        ))}
      </div>
    </>
  );
}

// ─── Trend: a line over time that crosses a target ────────────────────────────────────────────────────────────────

export function Trend({ scene }: Of<"trend">) {
  const cue = useCue();
  const time = useTime();
  const thAt = cue(scene.thresholdAt);
  const dropAt = cue(scene.dropAt);
  const x0 = 220;
  const x1 = 1480;
  const y0 = 290;
  const y1 = 820;
  const values = scene.points;
  const lo = Math.min(...values, scene.threshold) - 1.5;
  const hi = Math.max(...values, scene.threshold) + 1;
  const px = (i: number) => x0 + ((x1 - x0) * i) / (values.length - 1);
  const py = (v: number) => y1 - ((y1 - y0) * (v - lo)) / (hi - lo);
  const draw = ease(time, 600, Math.max(800, dropAt - 600));
  const shown = Math.max(1, Math.floor(draw * (values.length - 1)) + 1);
  const pts = values.slice(0, shown).map((v, i) => [px(i), py(v)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" ");
  const area = `${d} L ${pts.at(-1)![0]} ${y1} L ${x0} ${y1} Z`;
  const below = values.map((v, i) => [v, i] as const).filter(([v]) => v < scene.threshold);
  return (
    <>
      <Layer>
        <defs>
          <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={TONES.teal.main} stopOpacity={0.35} />
            <stop offset="1" stopColor={TONES.teal.main} stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => (
          <line key={k} x1={x0} x2={x1} y1={y0 + ((y1 - y0) * k) / 4} y2={y0 + ((y1 - y0) * k) / 4} stroke={FAINT} strokeWidth={2} />
        ))}
        <path d={area} fill="url(#area)" />
        <path d={d} fill="none" stroke={TONES.teal.main} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={8} fill={values[i] < scene.threshold ? TONES.rose.main : "white"} />
        ))}
        <line x1={x0} x2={x0 + (x1 - x0) * ease(time, thAt, 700)} y1={py(scene.threshold)} y2={py(scene.threshold)} stroke={TONES.amber.main} strokeWidth={4} strokeDasharray="14 10" />
        {time > dropAt &&
          below.map(([v, i]) => {
            const wave = ((time - dropAt) / 1400) % 1;
            return i < shown ? <circle key={i} cx={px(i)} cy={py(v)} r={14 + wave * 40} fill="none" stroke={TONES.rose.main} strokeWidth={4} opacity={1 - wave} /> : null;
          })}
      </Layer>
      <div style={{ ...at(x1 - 260, py(scene.threshold) - 54), opacity: ease(time, thAt + 400, 400), color: TONES.amber.main, fontSize: 30, fontWeight: 760 }}>
        Target {scene.threshold}%
      </div>
      {below.length > 0 && time > dropAt && (
        <div style={{ ...centred(px(below.at(-1)![1]), py(below.at(-1)![0]) + 70), color: TONES.rose.main, fontSize: 40, fontWeight: 820, opacity: ease(time, dropAt, 400) }}>
          {below.at(-1)![0]}%
        </div>
      )}
      {values.map((_, i) => (
        <div key={i} style={{ ...centred(px(i), y1 + 32), color: MUTED, fontSize: 22, opacity: 0.8 }}>
          {["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][i % 12]}
        </div>
      ))}
      <div style={{ ...at(1600, 262, { width: RIGHT - 1600 }), display: "flex", flexDirection: "column", gap: 18 }}>
        {scene.labels.map((f, i) => (
          <Card key={i} item={f} order={i + 1} size={29} orb={52} from={[60, 0]} style={{ padding: "16px 24px" }} />
        ))}
      </div>
    </>
  );
}

// ─── Table: rows that slide in, with marks for who does what ──────────────────────────────────────────────────────

const MARKS: Record<string, { text: string; tone: Tone }> = {
  P: { text: "Plan", tone: "blue" },
  D: { text: "Delegate", tone: "teal" },
  R: { text: "R", tone: "teal" },
  A: { text: "A", tone: "amber" },
  C: { text: "C", tone: "violet" },
  I: { text: "I", tone: "slate" },
};

export function Table({ scene }: Of<"table">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const cols = scene.head.length;
  const widths = [1.55, ...Array(cols - 1).fill(1)];
  const total = widths.reduce((a, b) => a + b, 0);
  const colW = widths.map((w) => (SPAN * w) / total);
  const rowH = scene.footer ? 88 : Math.min(100, 560 / scene.rows.length);
  const flag = scene.flagAt ? ease(time, cue(scene.flagAt), 500) : 0;
  const cellOf = (text: string, j: number, from: number) => {
    const mark = MARKS[text];
    if (j > 0 && mark) {
      const p = rise(from + j * 120);
      const t = TONES[mark.tone];
      const round = text.length === 1 && text !== "P" && text !== "D";
      return (
        <div style={{ transform: `scale(${p})`, padding: round ? 0 : "6px 22px", width: round ? 58 : undefined, height: round ? 58 : undefined, display: "grid", placeItems: "center", borderRadius: 99, background: t.deep, boxShadow: `0 0 20px rgba(${t.glow},0.5)`, fontSize: 27, fontWeight: 800 }}>
          {mark.text}
        </div>
      );
    }
    if (text === "✓") return <div style={{ transform: `scale(${rise(from + j * 120)})` }}><Icon name="CircleCheck" size={46} color={TONES.green.main} /></div>;
    if (text === "—") return <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 34 }}>—</div>;
    return <div style={{ fontSize: j === 0 ? 31 : 28, fontWeight: j === 0 ? 700 : 500, color: j === 0 ? INK : MUTED, lineHeight: 1.2 }}>{text}</div>;
  };
  let x = LEFT;
  const xs = colW.map((w) => ((x += w), x - w));
  return (
    <>
      <div style={{ ...at(LEFT, 250, { width: SPAN, height: 66 }), opacity: ease(time, 300, 500), borderRadius: 16, background: "rgba(255,255,255,0.08)" }} />
      {scene.head.map((h, j) => (
        <div key={j} style={{ ...at(xs[j] + 26, 250, { width: colW[j] - 40, height: 66 }), display: "flex", alignItems: "center", justifyContent: j ? "center" : "flex-start", fontSize: 26, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: TONES.teal.main, opacity: ease(time, 300 + j * 100, 400) }}>
          {h}
        </div>
      ))}
      {scene.rows.map((row, i) => {
        const from = cue(row.at, i);
        const p = rise(from);
        const top = 330 + i * (rowH + 8);
        const flagged = row.flag ? flag : 0;
        return (
          <div key={i} style={{ ...at(LEFT, top, { width: SPAN, height: rowH }), ...enter(p, -80, 0, 1), borderRadius: 16, background: flagged ? `rgba(${TONES.amber.glow},${0.12 * flagged})` : "rgba(255,255,255,0.035)", borderLeft: `6px solid ${flagged ? TONES.amber.main : "rgba(255,255,255,0.12)"}`, boxShadow: lit(time, from, "teal") }}>
            {row.cells.map((c, j) => (
              <div key={j} data-fit="cell" style={{ ...at(xs[j] - LEFT + 26, 0, { width: colW[j] - 40, height: rowH }), display: "flex", alignItems: "center", justifyContent: j ? "center" : "flex-start", textAlign: j ? "center" : "left" }}>
                {cellOf(c, j, from)}
              </div>
            ))}
            {row.flag && flagged > 0 && (
              <div style={{ position: "absolute", right: -10, top: -14, padding: "2px 14px", borderRadius: 99, background: TONES.amber.deep, fontSize: 20, fontWeight: 800, opacity: flagged }}>REVIEW</div>
            )}
          </div>
        );
      })}
      {scene.footer && <Banner item={scene.footer} y={330 + scene.rows.length * (rowH + 8) + 50} order={scene.rows.length} />}
    </>
  );
}

// ─── Tree: who contracts with whom ────────────────────────────────────────────────────────────────────────────────

export function Tree({ scene }: Of<"tree">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const levels = Math.max(...scene.nodes.map((n) => n.level)) + 1;
  const ys = Array.from({ length: levels }, (_, l) => 345 + (l * 470) / Math.max(1, levels - 1));
  const pos = new Map<string, [number, number]>();
  for (let l = 0; l < levels; l++) {
    const row = scene.nodes.filter((n) => n.level === l);
    row.forEach((n, i) => pos.set(n.id, [LEFT + (SPAN * (i + 0.5)) / row.length, ys[l]]));
  }
  const root = scene.nodes[0];
  const [rx, ry] = pos.get(root.id)!;
  const ring = scene.ring;
  const ringAt = ring ? cue(ring.at, 0) : 0;
  const rp = ease(time, ringAt, 900);
  const width = Math.min(420, SPAN / Math.max(...Array.from({ length: levels }, (_, l) => scene.nodes.filter((n) => n.level === l).length)) - 60);
  return (
    <>
      <Layer>
        {ring && (
          <g opacity={rp}>
            <ellipse cx={rx} cy={ry} rx={330 * (0.7 + 0.3 * rp)} ry={105 * (0.7 + 0.3 * rp)} fill="none" stroke={TONES.amber.main} strokeWidth={5} strokeDasharray="22 12" strokeDashoffset={-time * 0.06} />
            <ellipse cx={rx} cy={ry} rx={350} ry={118} fill="none" stroke={`rgba(${TONES.amber.glow},0.25)`} strokeWidth={16} />
          </g>
        )}
        {scene.nodes.map((n, i) => {
          if (!n.parent) return null;
          const [x1, y1] = pos.get(n.parent)!;
          const [x2, y2] = pos.get(n.id)!;
          return <Wire key={i} x1={x1} y1={y1 + 50} x2={x2} y2={y2 - 50} from={cue(n.at, i)} tone={n.missing ? "amber" : n.dotted ? "violet" : "teal"} dash={n.dotted || n.missing} flow={n.dotted || n.missing ? undefined : "out"} bend={n.dotted ? 0.15 : 0} />;
        })}
      </Layer>
      {scene.nodes.map((n, i) => {
        const [x, y] = pos.get(n.id)!;
        const blink = n.missing ? 0.6 + 0.4 * Math.sin(time / 180) : 1;
        return (
          <div key={i} style={{ ...centred(x, y, width), opacity: blink }}>
            <Card
              item={n.missing ? { ...n, icon: n.icon ?? "CircleHelp", tone: "amber" } : n}
              order={i}
              size={29}
              orb={56}
              from={[0, -40]}
              style={n.missing || n.dotted ? { borderStyle: "dashed", borderColor: TONES[n.missing ? "amber" : "violet"].main } : undefined}
            />
          </div>
        );
      })}
      {ring && (
        <div style={{ ...at(rx + 360, ry - 26), opacity: ease(time, ringAt + 500, 400), padding: "6px 20px", borderRadius: 99, background: TONES.amber.deep, fontSize: 26, fontWeight: 800, whiteSpace: "nowrap", transform: `scale(${rise(ringAt + 500)})` }}>
          {ring.label}
        </div>
      )}
    </>
  );
}

// ─── Timeline: a year of oversight ────────────────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function Timeline({ scene }: Of<"timeline">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const x0 = 640;
  const step = (RIGHT - 40 - x0) / 11;
  const laneY = (k: number) => 360 + k * 165;
  const inc = scene.incident;
  const incAt = inc ? cue(inc.at, 9) : 0;
  return (
    <>
      {MONTHS.map((m, i) => (
        <div key={m} style={{ ...centred(x0 + i * step, 268), color: MUTED, fontSize: 25, fontWeight: 700, opacity: ease(time, 300 + i * 50, 300) }}>{m}</div>
      ))}
      <Layer>
        {MONTHS.map((_, i) => (
          <line key={i} x1={x0 + i * step} x2={x0 + i * step} y1={295} y2={laneY(scene.lanes.length - 1) + 60} stroke={FAINT} strokeWidth={2} opacity={ease(time, 300 + i * 50, 300)} />
        ))}
        {scene.lanes.map((lane, k) => (
          <line key={k} x1={x0 - 30} x2={x0 - 30 + (RIGHT - x0) * ease(time, cue(lane.at, k), 900)} y1={laneY(k)} y2={laneY(k)} stroke={`rgba(${TONES[lane.tone ?? "teal"].glow},0.4)`} strokeWidth={4} />
        ))}
        {inc && time > incAt && (
          <Wire x1={x0 + inc.month * step} y1={laneY(scene.lanes.length - 1) + 110} x2={x0 + inc.month * step + step * 0.5} y2={laneY(inc.lane) + 30} from={incAt + 500} tone="rose" dash />
        )}
      </Layer>
      {scene.lanes.map((lane, k) => (
        <div key={k} style={{ ...at(LEFT, laneY(k), { width: 440 }), transform: "translateY(-50%)" }}>
          <Card item={lane} order={k} size={30} orb={54} from={[-50, 0]} style={{ padding: "16px 22px" }} />
        </div>
      ))}
      {scene.lanes.map((lane, k) =>
        lane.months.map((m, j) => {
          const p = rise(cue(lane.at, k) + 300 + j * 110);
          const t = TONES[lane.tone ?? "teal"];
          const size = 30 + k * 10;
          return (
            <div key={`${k}-${j}`} style={{ ...centred(x0 + m * step, laneY(k)), transform: `translate(-50%, -50%) scale(${p}) rotate(${k === 2 ? 45 : 0}deg)`, width: size, height: size, borderRadius: k === 2 ? 8 : "50%", background: `radial-gradient(circle at 30% 30%, ${t.main}, ${t.deep})`, boxShadow: `0 0 20px rgba(${t.glow},0.6)` }} />
          );
        }),
      )}
      {inc && (
        <>
          <div style={{ ...centred(x0 + inc.month * step + step * 0.5, laneY(inc.lane)), transform: `translate(-50%, -50%) scale(${rise(incAt + 900)})`, width: 46, height: 46, borderRadius: 10, display: "grid", placeItems: "center", background: TONES.rose.deep, border: `3px solid ${TONES.rose.main}`, boxShadow: `0 0 30px rgba(${TONES.rose.glow},0.8)` }}>
            <Icon name="Search" size={26} color="white" />
          </div>
          <div style={{ ...centred(x0 + inc.month * step, laneY(scene.lanes.length - 1) + 130), opacity: rise(incAt), display: "flex", alignItems: "center", gap: 14, padding: "10px 24px", borderRadius: 99, background: "rgba(8,20,52,0.9)", border: `2px solid ${TONES.rose.main}`, fontSize: 28, fontWeight: 760, whiteSpace: "nowrap" }}>
            <Icon name="Zap" size={32} color={TONES.rose.main} />
            {inc.title}
          </div>
        </>
      )}
    </>
  );
}

// ─── Decision: a gate and where it leads ──────────────────────────────────────────────────────────────────────────

export function Decision({ scene }: Of<"decision">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const before = scene.before ?? [];
  const gx = before.length ? 1060 : 720;
  const gy = 575;
  const gAt = cue(scene.gate.at, before.length);
  const gp = rise(gAt, 80);
  const n = scene.outcomes.length;
  const ox = 1680;
  const oys = scene.outcomes.map((_, i) => (n === 1 ? gy : 330 + (i * 500) / (n - 1)));
  const back = scene.back;
  const backAt = back ? cue(back.at, 9) : 0;
  return (
    <>
      <Layer>
        {before.map((b, i) => (
          <Wire key={i} x1={LEFT + 400} y1={330 + i * 160} x2={gx - 180} y2={gy} from={cue(b.at, i) + 300} tone={b.tone ?? "blue"} flow="out" bend={0.05} />
        ))}
        {scene.outcomes.map((o, i) => (
          <Wire key={i} x1={gx + 175} y1={gy} x2={ox} y2={oys[i]} from={cue(o.at, before.length + 1 + i)} tone={o.tone ?? "teal"} flow="out" bend={(i - (n - 1) / 2) * -0.08} />
        ))}
        {back && (() => {
          const d = `M ${ox + 300} ${oys[n - 1] + 70} C ${ox + 300} ${930}, ${gx} ${960}, ${gx} ${gy + 190}`;
          const p = ease(time, backAt, 1000);
          return (
            <g>
              <path d={d} fill="none" stroke={TONES.violet.main} strokeWidth={5} strokeDasharray={`${1500 * p} 1500`} strokeLinecap="round" />
            </g>
          );
        })()}
      </Layer>
      {before.map((b, i) => (
        <div key={i} style={{ ...at(LEFT, 330 + i * 160, { width: 400 }), transform: "translateY(-50%)" }}>
          <Card item={b} order={i} size={28} orb={50} from={[-50, 0]} style={{ padding: "14px 20px" }} />
        </div>
      ))}
      <div style={{ ...centred(gx, gy), width: 330, height: 330, opacity: Math.min(1, gp * 1.5), transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * gp})` }}>
        <div style={{ position: "absolute", inset: 48, transform: "rotate(45deg)", borderRadius: 30, background: `linear-gradient(135deg, rgba(${TONES.amber.glow},0.45), rgba(${TONES.amber.glow},0.1))`, border: `4px solid ${TONES.amber.main}`, boxShadow: lit(time, gAt, "amber") }} />
        <div data-fit="gate" style={{ position: "absolute", inset: 70, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 6 }}>
          {scene.gate.icon && <Icon name={scene.gate.icon} size={46} color="white" />}
          <div style={{ fontSize: 28, fontWeight: 780, lineHeight: 1.1 }}>{scene.gate.title}</div>
        </div>
      </div>
      {scene.outcomes.map((o, i) => (
        <div key={i} style={{ ...at(ox, oys[i], { width: RIGHT - ox }), transform: "translateY(-50%)" }}>
          <Card item={o} order={before.length + 1 + i} size={30} orb={56} from={[60, 0]} />
        </div>
      ))}
      {back && (
        <div style={{ ...centred((gx + ox) / 2 + 100, 905), opacity: ease(time, backAt + 600, 400), padding: "8px 24px", borderRadius: 99, background: "rgba(8,20,52,0.9)", border: `2px solid ${TONES.violet.main}`, color: TONES.violet.main, fontSize: 27, fontWeight: 760, whiteSpace: "nowrap" }}>
          ↺ {back.label}
        </div>
      )}
    </>
  );
}

// ─── Cards: big cards that turn over ──────────────────────────────────────────────────────────────────────────────

export function Cards({ scene }: Of<"cards">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.cards.length;
  const gap = 36;
  const w = (SPAN - gap * (n - 1)) / n;
  const top = 262;
  const h = scene.footer ? 470 : 600;
  const revealAt = scene.revealAt ? cue(scene.revealAt) : 0;
  return (
    <>
      {scene.cards.map((card, i) => {
        const from = cue(card.at, i);
        const p = rise(from, 70);
        const t = TONES[card.tone ?? "teal"];
        const hidden = card.mystery ? 1 - ease(time, revealAt, 700) : 0;
        return (
          <div key={i} style={{ ...at(LEFT + i * (w + gap), top, { width: w, height: h }), perspective: 1800 }}>
            <div
              data-fit="card"
              style={{
                position: "relative",
                ...glass(card.tone ?? "teal"),
                boxShadow: lit(time, from, card.tone ?? "teal"),
                height: "100%",
                boxSizing: "border-box",
                padding: "34px 32px",
                opacity: Math.min(1, p * 1.6),
                transform: `rotateY(${(1 - p) * 85}deg) translateY(${(1 - p) * 40}px)`,
                transformOrigin: "0 50%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 20,
              }}
            >
              {(card.icon || card.pic) && <Orb icon={card.icon} pic={card.pic} tone={card.tone ?? "teal"} size={96} spin={time * 0.03} />}
              {card.big && <div style={{ fontSize: n > 4 ? 50 : 58, fontWeight: 820, color: t.main, lineHeight: 1.05 }}>{card.big}</div>}
              <div style={{ fontSize: n > 4 ? 33 : 39, fontWeight: 760, lineHeight: 1.12, opacity: 1 - hidden * 0.6 }}>{card.title}</div>
              {card.text && <div style={{ fontSize: n > 4 ? 27 : 31, color: MUTED, lineHeight: 1.3, opacity: 1 - hidden * 0.8 }}>{card.text}</div>}
              {card.mystery && hidden > 0.02 && (
                <div style={{ position: "absolute", right: 24, top: 18, fontSize: 96, fontWeight: 820, color: TONES.amber.main, opacity: hidden * (0.7 + 0.3 * Math.sin(time / 250 + i)), transform: `scale(${0.6 + 0.4 * hidden})` }}>?</div>
              )}
            </div>
          </div>
        );
      })}
      {scene.footer && <Banner item={scene.footer} y={top + h + 70} order={n} />}
    </>
  );
}

// ─── Profile: an organisation in numbers, then one word ───────────────────────────────────────────────────────────

export function Profile({ scene }: Of<"profile">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const wordAt = cue(scene.word.at, 9);
  const dim = 1 - 0.78 * ease(time, wordAt, 700);
  const wp = rise(wordAt, 70);
  const statW = (RIGHT - 860 - 30 * 3) / 4;
  return (
    <>
      <div style={{ opacity: dim }}>
        <div style={{ ...at(LEFT, 280, { width: 640 }), ...enter(rise(400), -60, 0) }}>
          <Orb icon="Building2" pic={scene.pic} tone="blue" size={170} spin={time * 0.03} />
          <div style={{ marginTop: 30, fontSize: 70, fontWeight: 820, lineHeight: 1.02 }}>{scene.name}</div>
          <div style={{ marginTop: 12, fontSize: 32, color: MUTED }}>{scene.sub}</div>
        </div>
        {scene.stats.map((s, i) => {
          const from = cue(s.at, i);
          const p = rise(from);
          return (
            <div key={i} style={{ ...at(860 + i * (statW + 30), 270, { width: statW }), ...enter(p, 0, 40) }}>
              <div style={{ fontSize: 104, fontWeight: 820, lineHeight: 1, background: `linear-gradient(180deg, #fff, ${TONES[s.tone ?? "teal"].main})`, WebkitBackgroundClip: "text", color: "transparent" }}>
                <Count value={s.value} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} from={from} />
              </div>
              <div style={{ marginTop: 6, fontSize: 30, color: MUTED }}>{s.label}</div>
              <div style={{ marginTop: 14, height: 4, width: `${100 * ease(time, from, 1200)}%`, borderRadius: 2, background: TONES[s.tone ?? "teal"].main }} />
            </div>
          );
        })}
        <div style={{ ...at(860, 560, { width: RIGHT - 860 }), display: "grid", gridTemplateColumns: `repeat(${scene.tiles.length}, 1fr)`, gap: 24 }}>
          {scene.tiles.map((tile, i) => (
            <Card key={i} item={tile} order={i + 4} vertical size={30} orb={58} />
          ))}
        </div>
      </div>
      {time > wordAt && (
        <div style={{ ...centred(WIDTH / 2, 600), opacity: Math.min(1, wp * 1.4), transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * wp})`, textAlign: "center" }}>
          <div style={{ fontSize: 170, fontWeight: 840, letterSpacing: "-0.02em", background: `linear-gradient(180deg, #fff 30%, ${TONES.amber.main})`, WebkitBackgroundClip: "text", color: "transparent", filter: `drop-shadow(0 0 40px rgba(${TONES.amber.glow},0.5))` }}>
            {scene.word.text}
          </div>
          <div style={{ margin: "0 auto", height: 6, width: 900 * ease(time, wordAt + 300, 900), borderRadius: 3, background: `linear-gradient(90deg, transparent, ${TONES.amber.main}, transparent)` }} />
        </div>
      )}
    </>
  );
}

// ─── Quad: four areas, and one measure opened up ──────────────────────────────────────────────────────────────────

export function Quad({ scene }: Of<"quad">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const w = 560;
  const h = 290;
  const fAt = cue(scene.focus.at, 4);
  const fp = rise(fAt, 80);
  const stamp = scene.stamp;
  const sAt = stamp ? cue(stamp.at, 9) : 0;
  const sp = stamp ? rise(sAt, 160) : 0;
  const fx = LEFT + 2 * w + 60;
  return (
    <>
      {scene.quadrants.map((q, i) => (
        <div key={i} style={at(LEFT + (i % 2) * (w + 24), 258 + Math.floor(i / 2) * (h + 24), { width: w, height: h })}>
          <Card item={q} order={i} vertical size={34} orb={66} style={{ height: h, boxSizing: "border-box" }} />
        </div>
      ))}
      <Layer>
        <Wire x1={LEFT + 2 * w + 24} y1={575} x2={fx} y2={575} from={fAt} tone={scene.focus.tone ?? "teal"} flow="out" />
      </Layer>
      <div style={{ ...at(fx, 258, { width: RIGHT - fx, height: 2 * h + 24 }), ...glass(scene.focus.tone ?? "teal"), boxShadow: lit(time, fAt, scene.focus.tone ?? "teal"), boxSizing: "border-box", padding: "30px 40px", opacity: Math.min(1, fp * 1.5), transform: `perspective(2000px) rotateY(${(1 - fp) * -30}deg)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          {(scene.focus.icon || scene.focus.pic) && <Orb icon={scene.focus.icon} pic={scene.focus.pic} tone={scene.focus.tone ?? "teal"} size={74} spin={time * 0.03} />}
          <div>
            <div style={{ fontSize: 40, fontWeight: 800 }}>{scene.focus.title}</div>
            {scene.focus.text && <div style={{ fontSize: 26, color: MUTED }}>{scene.focus.text}</div>}
          </div>
        </div>
        <div data-fit="fields" style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 12, height: 2 * h + 24 - 170 }}>
          {scene.focus.fields.map(([k, v], i) => {
            const p = rise(fAt + 400 + i * 260);
            return (
              <div key={i} style={{ ...enter(p, 40, 0, 1), display: "flex", gap: 24, alignItems: "baseline", padding: "10px 18px", borderRadius: 14, background: "rgba(255,255,255,0.05)" }}>
                <div style={{ flex: "none", width: 230, color: TONES[scene.focus.tone ?? "teal"].main, fontSize: 25, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>{k}</div>
                <div style={{ fontSize: 29, fontWeight: 600 }}>{v}</div>
              </div>
            );
          })}
        </div>
        {stamp && time > sAt && (
          <div style={{ position: "absolute", right: 40, bottom: 34, transform: `rotate(-12deg) scale(${2 - sp})`, opacity: Math.min(1, sp * 1.4), padding: "10px 28px", border: `5px solid ${TONES.green.main}`, borderRadius: 16, color: TONES.green.main, fontSize: 40, fontWeight: 860, letterSpacing: "0.1em", textTransform: "uppercase", background: "rgba(8,20,52,0.85)" }}>
            {stamp.text}
          </div>
        )}
      </div>
    </>
  );
}

// ─── Lanes: who belongs where ─────────────────────────────────────────────────────────────────────────────────────

export function Lanes({ scene }: Of<"lanes">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const n = scene.lanes.length;
  const gap = 16;
  const h = Math.min(170, ((scene.footer ? 530 : 620) - gap * (n - 1)) / n);
  const labelW = 520;
  return (
    <>
      {scene.lanes.map((lane, k) => {
        const from = cue(lane.at, k);
        const top = 258 + k * (h + gap);
        const t = TONES[lane.tone ?? "teal"];
        return (
          <div key={k}>
            <div style={at(LEFT, top, { width: labelW, height: h })}>
              <Card item={lane} order={k} size={30} orb={54} from={[-50, 0]} style={{ height: h, boxSizing: "border-box", padding: "14px 22px" }} />
            </div>
            <div style={{ ...at(LEFT + labelW + 24, top, { width: SPAN - labelW - 24, height: h }), borderRadius: 22, background: `linear-gradient(90deg, rgba(${t.glow},0.14), rgba(${t.glow},0.03))`, border: `1.5px solid rgba(${t.glow},0.3)`, opacity: ease(time, from, 600), display: "flex", alignItems: "center", gap: 20, padding: "0 26px", boxSizing: "border-box" }}>
              {lane.chips.map((chip, j) => {
                const c = cue(chip.at, k + j);
                const p = rise(c);
                return (
                  <div key={j} style={{ ...enter(p, 200, 0, 0.8), padding: "14px 28px", borderRadius: 99, background: t.deep, boxShadow: lit(time, c, lane.tone ?? "teal"), fontSize: 33, fontWeight: 760, whiteSpace: "nowrap" }}>
                    {chip.title}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {scene.footer && <Banner item={scene.footer} y={258 + n * (h + gap) + 44} order={n + 4} />}
    </>
  );
}

// ─── Stage: 3D pictures that come in as they are said, with lines, areas and notes ────────────────────────────────

/** A point on a quadratic curve, as Wire draws it. */
function curve(x1: number, y1: number, x2: number, y2: number, bend: number) {
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
  const my = (y1 + y2) / 2 + (x2 - x1) * bend;
  return (s: number) => {
    const u = 1 - s;
    return [u * u * x1 + 2 * u * s * mx + s * s * x2, u * u * y1 + 2 * u * s * my + s * s * y2];
  };
}

export function Stage({ scene }: Of<"stage">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const spots = scene.spots;
  const size = (i: number) => spots[i].size ?? 200;
  const leave = (gone: string | undefined) => (gone ? 1 - ease(time, cue(gone), 600) : 1);
  const stats = scene.stats ?? [];
  /** Where a line starts and ends: at the edge of each picture, or under its label when it comes from below. */
  const ends = (link: { from: number; to: number; bend?: number }) => {
    const [a, b] = [spots[link.from], spots[link.to]];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    const reach = (i: number, down: number) => {
      const r = size(i) * 0.58;
      const spot = spots[i];
      return spot.label && down > 0.35 ? r + (spot.sub ? 120 : 70) / down : r;
    };
    const [ra, rb] = [reach(link.from, uy), reach(link.to, -uy)];
    return { ux, points: [a.x + ux * ra, a.y + uy * ra, b.x - ux * rb, b.y - uy * rb] as const };
  };
  return (
    <>
      {(scene.zones ?? []).map((zone, i) => {
        const from = cue(zone.at, i);
        const p = rise(from, 80);
        const t = TONES[zone.tone ?? "teal"];
        return (
          <div
            key={`z${i}`}
            style={{
              ...at(zone.x, zone.y, { width: zone.w, height: zone.h }),
              borderRadius: 48,
              border: `3px dashed rgba(${t.glow},0.7)`,
              background: `radial-gradient(ellipse at 50% 40%, rgba(${t.glow},0.13), rgba(${t.glow},0.04) 70%)`,
              boxShadow: lit(time, from, zone.tone ?? "teal"),
              opacity: Math.min(1, p * 1.4),
              transform: `scale(${0.9 + 0.1 * p})`,
            }}
          >
            <div style={{ position: "absolute", left: 36, top: -26, padding: "6px 22px", borderRadius: 99, background: t.deep, border: `2px solid ${t.main}`, fontSize: 28, fontWeight: 760, whiteSpace: "nowrap" }}>
              {zone.label}
            </div>
          </div>
        );
      })}
      <Layer>
        {(scene.links ?? []).map((link, i) => {
          const from = cue(link.at, i + 1);
          const [x1, y1, x2, y2] = ends(link).points;
          return (
            <g key={i} opacity={leave(link.gone)}>
              <Wire x1={x1} y1={y1} x2={x2} y2={y2} from={from} tone={link.tone ?? "teal"} dash={link.dash} bend={link.bend ?? 0} flow={link.carry ? undefined : "out"} />
            </g>
          );
        })}
      </Layer>
      {(scene.links ?? []).map((link, i) => {
        const from = cue(link.at, i + 1);
        const { ux, points } = ends(link);
        const point = curve(...points, link.bend ?? 0);
        const [mx, my] = point(0.5);
        const lp = rise(from + 400);
        const t = TONES[link.tone ?? "teal"];
        const gone = leave(link.gone);
        const travel = time - from - 700;
        return (
          <div key={`l${i}`} style={{ opacity: gone }}>
            {link.carry && travel > 0 &&
              [0, 0.5].map((k) => {
                const s = ((travel / 2600 + k) % 1 + 1) % 1;
                const [x, y] = point(s);
                return (
                  <div key={k} style={{ ...centred(x, y), opacity: Math.sin(Math.PI * s) }}>
                    <Pic name={link.carry!} size={74} still />
                  </div>
                );
              })}
            {link.label && (
              <div
                style={{
                  ...centred(mx, my - (Math.abs(ux) > 0.5 ? 40 : 0)),
                  transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * lp})`,
                  opacity: Math.min(1, lp * 1.5),
                  padding: "6px 20px",
                  borderRadius: 99,
                  background: "rgba(10,26,64,0.95)",
                  border: `2px solid ${t.main}`,
                  color: t.main,
                  fontSize: 27,
                  fontWeight: 760,
                  whiteSpace: "nowrap",
                }}
              >
                {link.label}
              </div>
            )}
          </div>
        );
      })}
      {spots.map((spot, i) => {
        const from = cue(spot.at, i);
        const p = rise(from, 90);
        const w = size(i);
        const out = spot.out ? ease(time, cue(spot.out), 700) : 0;
        const tone = spot.tone ?? "teal";
        const t = TONES[tone];
        const wave = (time - from) / 1400;
        const badgeAt = spot.badge ? cue(spot.badge.at, i) : 0;
        const bp = spot.badge ? rise(badgeAt, 140) : 0;
        return (
          <div
            key={`s${i}`}
            style={{
              ...centred(spot.x, spot.y),
              opacity: Math.min(1, p * 1.5) * leave(spot.gone) * (1 - out * 0.6),
              transform: `translate(-50%, -50%) translateY(${(1 - p) * 70}px) scale(${0.45 + 0.55 * p})`,
              filter: out ? `grayscale(${out})` : undefined,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <div style={{ position: "relative" }}>
              {wave > 0 && wave < 1 && (
                <div style={{ position: "absolute", inset: -wave * 70, borderRadius: "50%", border: `4px solid ${t.main}`, opacity: (1 - wave) * 0.7 }} />
              )}
              <Pic name={spot.pic} size={w} glow={tone} />
              {spot.badge && (
                <div style={{ position: "absolute", right: -w * 0.12, top: -w * 0.08, transform: `scale(${bp})` }}>
                  <Pic name={spot.badge.pic} size={w * 0.42} still />
                </div>
              )}
            </div>
            {spot.label && (
              <div style={{ marginTop: 14, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ display: "inline-block", padding: "6px 22px", borderRadius: 16, background: "rgba(10,26,64,0.92)", border: "1.5px solid rgba(255,255,255,0.16)", borderTop: `3px solid ${t.main}`, fontSize: 32, fontWeight: 760, whiteSpace: "nowrap" }}>
                  {spot.label}
                </div>
                {spot.sub && <div style={{ marginTop: 8, fontSize: 25, color: MUTED, lineHeight: 1.2, maxWidth: Math.max(w * 1.7, 340) }}>{spot.sub}</div>}
              </div>
            )}
          </div>
        );
      })}
      {(scene.notes ?? []).map((note, i) => (
        <div key={`n${i}`} style={at(note.x, note.y, { width: note.w ?? 560 })}>
          <Card item={note} order={i + spots.length} size={31} orb={64} />
        </div>
      ))}
      {stats.map((stat, i) => {
        const from = cue(stat.at, i);
        const p = rise(from);
        const tone = stat.tone ?? "amber";
        return (
          <div key={`t${i}`} style={{ ...at(LEFT, 290 + i * 230, { width: 600 }), ...enter(p, -60, 0) }}>
            <div
              style={{
                fontSize: 108,
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: "-0.02em",
                background: `linear-gradient(180deg, #fff, ${TONES[tone].main})`,
                WebkitBackgroundClip: "text",
                color: "transparent",
              }}
            >
              <Count value={stat.value} decimals={stat.decimals} prefix={stat.prefix} suffix={stat.suffix} from={from} />
            </div>
            <div style={{ marginTop: 4, fontSize: 30, color: MUTED, lineHeight: 1.2 }}>{stat.label}</div>
          </div>
        );
      })}
    </>
  );
}

// ─── Compare: products side by side, a column at a time ───────────────────────────────────────────────────────────

/** yes and no become 3D ticks and crosses; anything else is a short text. */
function Verdict({ text, from }: { text: string; from: number }) {
  const p = useRise()(from, 150);
  const style: React.CSSProperties = { transform: `scale(${p})`, opacity: Math.min(1, p * 1.5) };
  if (text === "yes" || text === "no")
    return (
      <div style={{ ...style, display: "grid", placeItems: "center" }}>
        <Pic name={text === "yes" ? "check" : "cross"} size={62} still />
      </div>
    );
  return <div style={{ ...style, fontSize: 29, fontWeight: 700, color: TONES.amber.main, textAlign: "center", lineHeight: 1.15 }}>{text}</div>;
}

export function Compare({ scene }: Of<"compare">) {
  const cue = useCue();
  const rise = useRise();
  const time = useTime();
  const labelW = 470;
  const gap = 26;
  const n = scene.columns.length;
  const colW = (SPAN - labelW - gap * n) / n;
  const top = scene.note ? 240 : 250;
  const headH = scene.note ? 215 : 250;
  const rowH = scene.note ? 92 : 124;
  return (
    <>
      {scene.rows.map((row, r) => {
        const p = rise(500 + r * 150);
        return (
          <div key={r} style={{ ...at(LEFT, top + headH + r * rowH, { width: SPAN, height: rowH - 14 }), ...enter(p, -40, 0) }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 18, background: r % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)" }} />
            <div style={{ position: "absolute", left: 28, top: "50%", transform: "translateY(-50%)", width: labelW - 40, fontSize: 31, fontWeight: 650, lineHeight: 1.15 }}>{row}</div>
          </div>
        );
      })}
      {scene.columns.map((col, c) => {
        const from = cue(col.at, c);
        const p = rise(from, 80);
        const tone = col.tone ?? "teal";
        const x = LEFT + labelW + gap + c * (colW + gap);
        return (
          <div key={c}>
            <div
              data-fit="card"
              style={{
                ...at(x, top - 10, { width: colW, height: headH + scene.rows.length * rowH - 4 }),
                ...glass(tone),
                background: `linear-gradient(180deg, rgba(${TONES[tone].glow},0.2), rgba(${TONES[tone].glow},0.04) 40%)`,
                boxShadow: lit(time, from, tone),
                opacity: Math.min(1, p * 1.5) * 0.95,
                transform: `translateY(${(1 - p) * 50}px)`,
              }}
            />
            <div style={{ ...at(x, top, { width: colW, height: headH - 20 }), opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 50}px)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
              {col.pic && <Pic name={col.pic} size={scene.note ? 96 : 108} />}
              <div style={{ fontSize: 40, fontWeight: 800, color: TONES[tone].main }}>{col.title}</div>
              {col.text && <div style={{ fontSize: 24, color: MUTED, textAlign: "center" }}>{col.text}</div>}
            </div>
            {col.cells.map((cell, r) => (
              <div key={r} style={{ ...at(x, top + headH + r * rowH, { width: colW, height: rowH - 14 }), display: "grid", placeItems: "center", padding: "0 16px", boxSizing: "border-box" }}>
                <Verdict text={cell} from={from + 500 + r * 260} />
              </div>
            ))}
          </div>
        );
      })}
      {scene.note && <Banner item={scene.note} y={top + headH + scene.rows.length * rowH + 52} order={n + 1} />}
    </>
  );
}
