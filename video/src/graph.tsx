import { CARD, Icon, LINE, MUTED, PAGE, TONES, appear, ease, glow, useCue, useRise, useTime } from "./kit";
import type { Edge, Node, Scene } from "./scene";

type Point = [number, number];

const sizeOf = (node: Node) => ({
  w: node.w ?? (node.kind === "gate" ? 400 : node.kind === "person" ? 190 : 330),
  h: node.h ?? (node.kind === "gate" ? 190 : node.kind === "person" ? 200 : node.kind === "label" ? 60 : 130),
});

/** Where a line from the middle of the box towards a point leaves the box. */
function border(node: Node, [x, y]: Point, gap: number): Point {
  const { w, h } = sizeOf(node);
  const dx = x - node.x;
  const dy = y - node.y;
  const a = w / 2 + gap;
  const b = h / 2 + gap;
  // Straight up or down, or to the side, if the point is over or beside the box.
  const slope = node.kind === "gate";
  if (Math.abs(dx) < w / 2 - 20 && Math.abs(dy) > h / 2) {
    return [x, node.y + Math.sign(dy) * (slope ? (h / 2) * (1 - Math.abs(dx) / (w / 2)) + gap : b)];
  }
  if (Math.abs(dy) < h / 2 - 16 && Math.abs(dx) > w / 2) {
    return [node.x + Math.sign(dx) * (slope ? (w / 2) * (1 - Math.abs(dy) / (h / 2)) + gap : a), y];
  }
  const scale =
    node.kind === "gate"
      ? 1 / (Math.abs(dx) / a + Math.abs(dy) / b)
      : Math.min(dx ? a / Math.abs(dx) : Infinity, dy ? b / Math.abs(dy) : Infinity);
  return [node.x + dx * scale, node.y + dy * scale];
}

function route(from: Node, to: Node, edge: Edge): Point[] {
  const shift = edge.shift ?? 0;
  const a = sizeOf(from);
  const b = sizeOf(to);
  if (edge.via) {
    const first = border(from, edge.via[0], 6);
    const last = border(to, edge.via[edge.via.length - 1], 14);
    return [first, ...edge.via, last];
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Above each other, beside each other, or with a bend half way.
  if (Math.abs(dx) < Math.min(a.w, b.w) / 2 - 10) {
    const x = (Math.abs(dx) < 1 ? from.x : (a.w < b.w ? from.x : to.x)) + shift;
    const s = Math.sign(dy);
    return [[x, from.y + s * (a.h / 2 + 6)], [x, to.y - s * (b.h / 2 + 14)]];
  }
  if (Math.abs(dy) < Math.min(a.h, b.h) / 2 - 8) {
    const y = (Math.abs(dy) < 1 ? from.y : (a.h < b.h ? from.y : to.y)) + shift;
    const s = Math.sign(dx);
    return [[from.x + s * (a.w / 2 + 6), y], [to.x - s * (b.w / 2 + 14), y]];
  }
  const down = !edge.side && Math.abs(dy) - (a.h + b.h) / 2 > 30;
  if (down) {
    const s = Math.sign(dy);
    const start = from.y + s * (a.h / 2 + 6);
    const end = to.y - s * (b.h / 2 + 14);
    const middle = (start + end) / 2;
    return [[from.x + shift, start], [from.x + shift, middle], [to.x + shift, middle], [to.x + shift, end]];
  }
  const s = Math.sign(dx);
  const start = from.x + s * (a.w / 2 + 6);
  const end = to.x - s * (b.w / 2 + 14);
  const middle = (start + end) / 2;
  return [[start, from.y + shift], [middle, from.y + shift], [middle, to.y + shift], [end, to.y + shift]];
}

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The point some part of the way along, and the direction there in degrees. */
function along(points: Point[], part: number): { x: number; y: number; angle: number } {
  const lengths = points.slice(1).map((p, i) => distance(points[i], p));
  let left = part * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? Math.min(1, left / lengths[i]) : 0;
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      };
    }
    left -= lengths[i];
  }
  throw new Error("A line needs two points");
}

/** A line with round corners. */
function draw(points: Point[]) {
  let path = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const r = Math.min(24, distance(before, corner) / 2, distance(corner, after) / 2);
    const towards = (p: Point): Point => {
      const d = distance(corner, p) || 1;
      return [corner[0] + ((p[0] - corner[0]) * r) / d, corner[1] + ((p[1] - corner[1]) * r) / d];
    };
    path += `L${towards(before)}Q${corner} ${towards(after)}`;
  }
  return `${path}L${points[points.length - 1]}`;
}

export function Graph({ scene }: { scene: Extract<Scene, { type: "graph" }> }) {
  const time = useTime();
  const cue = useCue();
  const rise = useRise();
  const byId = new Map(scene.nodes.map((n, i) => [n.id, { node: n, order: i }]));
  const find = (id: string) => {
    const found = byId.get(id);
    if (!found) throw new Error(`There is no box "${id}" in "${scene.title}"`);
    return found;
  };

  const lines = scene.edges.map((edge, i) => {
    const from = find(edge.from);
    const to = find(edge.to);
    // Without its own words, an arrow arrives together with the last of its two boxes.
    const start = edge.at
      ? cue(edge.at)
      : Math.max(cue(from.node.at, from.order), cue(to.node.at, to.order) - 100) + 100;
    const points = route(from.node, to.node, edge);
    return { edge, points, start, drawn: ease(time, start, 600), key: i };
  });

  return (
    <>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {lines.map(({ edge, points, drawn, start, key }) => {
          if (drawn === 0) return null;
          const color = TONES[edge.tone ?? "grey"].main;
          const path = draw(points);
          const tip = along(points, drawn);
          return (
            <g key={key}>
              <mask id={`m${key}`} maskUnits="userSpaceOnUse" x={0} y={0} width={1920} height={1080}>
                <path
                  d={path}
                  fill="none"
                  stroke="white"
                  strokeWidth={16}
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - drawn}
                />
              </mask>
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth={5}
                strokeDasharray={edge.dash ? "14 12" : undefined}
                mask={`url(#m${key})`}
              />
              <path
                d="M-16,-12L6,0L-16,12Z"
                fill={color}
                transform={`translate(${tip.x} ${tip.y}) rotate(${tip.angle})`}
              />
              {edge.flow &&
                drawn === 1 &&
                [0, 0.5].map((offset) => {
                  const part = (((time - start - 600) / 2200 + offset) % 1 + 1) % 1;
                  const dot = along(points, part);
                  return (
                    <circle
                      key={offset}
                      cx={dot.x}
                      cy={dot.y}
                      r={9}
                      fill={color}
                      opacity={Math.min(1, 5 * Math.min(part, 1 - part))}
                    />
                  );
                })}
            </g>
          );
        })}
      </svg>
      {scene.nodes.map((node, i) => (
        <Box key={node.id} node={node} start={cue(node.at, i)} rise={rise} time={time} badgeAt={cue(node.badgeAt ?? node.at, i + 3)} />
      ))}
      {lines.map(({ edge, points, drawn, key }) => {
        if (!edge.label) return null;
        const { x, y } = along(points, edge.labelAt ?? 0.5);
        return (
          <div
            key={key}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: "translate(-50%, -50%)",
              opacity: Math.max(0, drawn * 2 - 1),
              borderRadius: 10,
              padding: "3px 14px",
              background: PAGE,
              color: TONES[edge.tone ?? "grey"].deep,
              fontSize: 31,
              fontWeight: 650,
              lineHeight: 1.15,
              textAlign: "center",
              whiteSpace: "pre",
            }}
          >
            {edge.label}
          </div>
        );
      })}
      {scene.legend && (
        <div style={{ position: "absolute", left: 90, bottom: 40, display: "flex", gap: 48, color: MUTED, fontSize: 30 }}>
          {scene.legend.map((l) => (
            <div key={l.text} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <svg width={64} height={8}>
                <line
                  x2={64}
                  y1={4}
                  y2={4}
                  stroke={TONES[l.tone ?? "grey"].main}
                  strokeWidth={5}
                  strokeDasharray={l.dash ? "14 12" : undefined}
                />
              </svg>
              {l.text}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Box({
  node,
  start,
  badgeAt,
  rise,
  time,
}: {
  node: Node;
  start: number;
  badgeAt: number;
  rise: (from: number) => number;
  time: number;
}) {
  const { w, h } = sizeOf(node);
  const tone = TONES[node.tone ?? "navy"];
  const progress = rise(start);
  const badge = rise(badgeAt);
  const words = (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: node.kind === "gate" ? 33 : 36, fontWeight: 650, lineHeight: 1.12, textWrap: "balance" }}>
        {node.text}
      </div>
      {node.sub && (
        <div style={{ marginTop: 5, color: node.tone && node.kind !== "person" ? tone.deep : MUTED, fontSize: 29, lineHeight: 1.15, textWrap: "balance" }}>
          {node.sub}
        </div>
      )}
    </div>
  );
  const place: React.CSSProperties = {
    position: "absolute",
    left: node.x - w / 2,
    top: node.y - h / 2,
    width: w,
    height: h,
    ...appear(progress, 24),
  };
  if (node.kind === "gate") {
    return (
      <div style={{ ...place, display: "grid", placeItems: "center", textAlign: "center" }}>
        <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <polygon
            points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
            fill={TONES.amber.soft}
            stroke={TONES.amber.main}
            strokeWidth={4}
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ position: "relative", width: w * 0.66 }}>{words}</div>
      </div>
    );
  }
  if (node.kind === "label") {
    return <div style={{ ...place, display: "grid", placeItems: "center", textAlign: "center", color: tone.deep }}>{words}</div>;
  }
  const person = node.kind === "person";
  return (
    <div
      data-fit={node.text}
      style={{
        ...place,
        display: "flex",
        flexDirection: person ? "column" : "row",
        alignItems: "center",
        justifyContent: "center",
        gap: person ? 8 : 18,
        border: `3px solid ${node.tone ? tone.main : LINE}`,
        borderRadius: person ? 32 : 20,
        padding: person ? 10 : "8px 18px",
        background: node.tone ? tone.soft : CARD,
        textAlign: person || !node.icon ? "center" : "left",
        boxShadow: glow(time, start, tone.main),
      }}
    >
      {node.icon && <Icon name={node.icon} size={person ? 66 : 50} color={tone.main} />}
      {words}
      {node.badge && (
        <div
          style={{
            position: "absolute",
            top: -30,
            right: -26,
            display: "flex",
            alignItems: "center",
            gap: 8,
            borderRadius: 99,
            padding: "7px 18px 7px 12px",
            background: TONES.teal.fill,
            color: "white",
            fontSize: 28,
            fontWeight: 650,
            opacity: badge,
            transform: `scale(${0.6 + 0.4 * badge})`,
            whiteSpace: "nowrap",
          }}
        >
          <Icon name="ShieldCheck" size={28} color="white" />
          {node.badge}
        </div>
      )}
    </div>
  );
}
