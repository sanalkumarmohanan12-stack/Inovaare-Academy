// The scenes of the scrolling story (presentation.html) that are not clips of their own: the logo drawn in light,
// the mountain with its three groups of climbers, the twins side by side, and the twins across the company.
import { AbsoluteFill, Easing, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Background, CLIMB_CAM, FONT, PATH, Peak, add, idle, move, pulse, screen, walk } from "./scenes";
import { CYAN, DEPTH, Glow, P1, P2, Shadow, Shine, Stage, Twin, pt } from "./twins";

const LOGO = { x: 0.95, y: -0.3, scale: 1.2 };

/** A glowing line from a to b, drawn up to `part` of its length. */
const Beam: React.FC<{ a: THREE.Vector2; b: THREE.Vector2; part: number; z?: number; width?: number; opacity?: number; color?: string }> = ({
  a, b, part, z = 0, width = 0.014, opacity = 1, color = CYAN,
}) => {
  if (part <= 0) return null;
  const end = a.clone().lerp(b, Math.min(1, part)), len = a.distanceTo(end), mid = a.clone().lerp(end, 0.5);
  const angle = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
  return (
    <mesh position={[mid.x, mid.y, z]} rotation={[0, 0, angle]}>
      <cylinderGeometry args={[width, width, Math.max(0.0001, len), 8]} />
      <meshBasicMaterial color={color} toneMapped={false} transparent opacity={opacity} />
    </mesh>
  );
};

/** Lines drawn one after another along a list of edges, `drawn` being how much of their total length is visible. */
const Drawn: React.FC<{ edges: [THREE.Vector2, THREE.Vector2][]; drawn: number; z?: number; width?: number; opacity?: number; color?: string }> = ({ edges, drawn, ...rest }) => {
  let left = drawn;
  return (
    <>
      {edges.map(([a, b], n) => {
        const len = a.distanceTo(b), part = Math.max(0, Math.min(1, left / len));
        left -= len;
        return <Beam key={n} a={a} b={b} part={part} {...rest} />;
      })}
    </>
  );
};
const edgesOf = (poly: number[][]) => poly.map((p, n) => [pt(p), pt(poly[(n + 1) % poly.length])] as [THREE.Vector2, THREE.Vector2]);
const OUTLINE = [...edgesOf(P1), ...edgesOf(P2)];
const OUTLINE_LENGTH = OUTLINE.reduce((n, [a, b]) => n + a.distanceTo(b), 0);

/**
 * The logo, drawn in light, which becomes the two twins with their eyes shut (0-190). Later the twins wake up, look
 * around and hop (190-300).
 */
export const Logo: React.FC = () => {
  const f = useCurrentFrame();
  const drawn = move(f, [0, 95], 0, OUTLINE_LENGTH, Easing.inOut(Easing.quad));
  const grow = move(f, [95, 150], 0, 1, Easing.out(Easing.back(1.4)));
  const lineFade = move(f, [120, 165], 1, 0);
  const eyes = move(f, [200, 214], 0, 1);
  const look: [number, number] = f < 214 ? [0, 0] : [Math.sin((f - 214) * 0.09) * 0.9, 0];
  const hop = pulse(f, 250, 270) * 0.14;
  const a = add(idle(f, 0), { eyes, look, y: hop, rotY: f > 225 && f < 248 ? 0.3 * pulse(f, 225, 248) : 0 });
  const b = add(idle(f, 1), { eyes, look, y: hop, rotY: f > 225 && f < 248 ? -0.3 * pulse(f, 225, 248) : 0, glow: pulse(f, 255, 290) });
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <Shine amount={pulse(f, 140, 185) * 0.8} />
        <group position={[LOGO.x, LOGO.y, 0]} scale={LOGO.scale}>
          <group scale={Math.max(0.0001, grow)} position={[0, 0.7 * (1 - grow), 0]}>
            <Twin i={0} pose={a} />
            <Twin i={1} pose={b} />
          </group>
          <Drawn edges={OUTLINE} drawn={drawn} z={DEPTH / 2 + 0.05} opacity={lineFade} />
          <Glow size={4.2} opacity={0.25 * Math.min(1, drawn / OUTLINE_LENGTH) * (0.4 + 0.6 * lineFade)} position={[0, 0.7, -0.5]} />
        </group>
        <Shadow x={LOGO.x} y={LOGO.y - 0.02} w={4.2} d={1.2} opacity={grow} />
      </Stage>
    </AbsoluteFill>
  );
};

/** The twins side by side, at rest, for the chapter with the line. Loops every six seconds. */
export const Pair: React.FC = () => {
  const f = useCurrentFrame();
  const look: [number, number] = [0.5 * Math.sin((2 * Math.PI * f) / 180), 0];
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <group position={[1.1, -0.35, 0]} scale={1.05}>
          <Twin i={0} pose={add(idle(f, 0), { x: -0.45, look, rotY: 0.12 })} />
          <Twin i={1} pose={add(idle(f, 1), { x: 0.45, look, rotY: -0.12, glow: 0.5 + 0.5 * Math.sin((2 * Math.PI * f) / 90) })} />
          <Glow size={4.6} opacity={0.18} position={[0, 0.7, -0.6]} />
        </group>
        <Shadow x={1.1} y={-0.37} w={4.2} d={1.2} />
      </Stage>
    </AbsoluteFill>
  );
};

// The mountain. Three groups of people stand at its foot: employees, customers and prospects. They wander in the fog
// (0-300) until a path is drawn up the mountain (300-420); then each group climbs as far as it needs (420-530).
const GROUND = -0.75;
const PATH_LENGTHS = PATH.slice(1).map((p, n) => PATH[n].distanceTo(p));
const PATH_TOTAL = PATH_LENGTHS.reduce((a, b) => a + b, 0);
/** The point a distance d along the path. */
const onPath = (d: number) => {
  for (let n = 0; n < PATH_LENGTHS.length; n++) {
    if (d <= PATH_LENGTHS[n]) return PATH[n].clone().lerp(PATH[n + 1], Math.max(0, d) / PATH_LENGTHS[n]);
    d -= PATH_LENGTHS[n];
  }
  return PATH[PATH.length - 1].clone();
};
/** Where someone is who started at `start` and has gone d: along the ground to the foot of the path, then up it. */
const travelled = (start: THREE.Vector2, d: number) => {
  const ground = start.distanceTo(PATH[0]);
  return d < ground ? start.clone().lerp(PATH[0], Math.max(0, d) / ground) : onPath(d - ground);
};
const L0 = PATH_LENGTHS[0];
const GROUPS = [
  { name: "Employees", color: "#ffffff", start: new THREE.Vector2(-2.75, GROUND), goal: PATH_TOTAL, lit: [60, 120], label: [0.8, 0.2] },
  { name: "Customers", color: "#5fe3fb", start: new THREE.Vector2(-1.55, GROUND), goal: PATH_TOTAL - 0.95, lit: [120, 180], label: [0.8, -0.1] },
  { name: "Prospects", color: "#f5b544", start: new THREE.Vector2(-0.35, GROUND), goal: L0 * 0.4, lit: [180, 240], label: [-0.5, 0.5] },
];
const STATIONS = [
  { name: "Learn", d: L0 * 0.3, label: [0.5, -0.12] },
  { name: "Practise", d: L0 * 0.68, label: [0.62, -0.1] },
  { name: "Check", d: L0, label: [0, 0.32] },
  { name: "Certify", d: PATH_TOTAL, label: [-0.62, 0.05] },
];

const Person: React.FC<{ color: string; dim: number; at: THREE.Vector2; lift: number }> = ({ color, dim, at, lift }) => {
  const c = new THREE.Color(color).lerp(new THREE.Color("#25386f"), dim);
  return (
    <group position={[at.x, at.y + lift, 0.15]} scale={0.85}>
      <mesh position={[0, 0.1, 0]}>
        <capsuleGeometry args={[0.05, 0.1, 6, 12]} />
        <meshPhysicalMaterial color={c} roughness={0.35} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <sphereGeometry args={[0.052, 20, 14]} />
        <meshPhysicalMaterial color={c} roughness={0.35} clearcoat={0.6} />
      </mesh>
    </group>
  );
};

export const Range: React.FC = () => {
  const f = useCurrentFrame();
  const fog = move(f, [0, 30], 0, 1) * move(f, [300, 380], 1, 0);
  const drawn = move(f, [300, 420], 0, PATH_TOTAL, Easing.inOut(Easing.quad));
  const flag = move(f, [512, 530], 0, 1, Easing.out(Easing.back(1.6)));
  const end = move(f, [520, 540], 0, 1);
  const spotlightOn = f >= 50 && f < 250;
  const labels: { text: string; at: THREE.Vector2; off: number[]; on: number; size?: number; color: string }[] = [];
  const groups = GROUPS.map((g, n) => {
    const lit = spotlightOn ? (f >= g.lit[0] && f < g.lit[1] ? 1 : 0) : 1;
    const goal = g.start.distanceTo(PATH[0]) + g.goal;
    const d = move(f, [420 + n * 10, 515], 0, goal, Easing.inOut(Easing.sin));
    const lost = f > 240 && f < 330 ? Math.sin(((f - 240) / 90) * Math.PI * 2 + n * 2) * 0.18 * pulse(f, 240, 330) : 0;
    const people = [0, 1, 2].map((k) => travelled(g.start, d - 0.2 * k).add(new THREE.Vector2(lost * (k % 2 ? -1 : 1), 0)));
    const walking = (d > 0 && d < goal) || lost !== 0;
    const climbing = f >= 330 && f < 520;
    labels.push({ text: g.name, at: people[0], off: f < 420 ? [-0.2, 0.55] : g.label, on: climbing ? 0 : spotlightOn ? lit : f < 330 ? 0.7 : end, color: g.color });
    return { g, people, dim: spotlightOn ? 1 - lit : 0, lit: spotlightOn && lit === 1, walking };
  });
  STATIONS.forEach((s) => labels.push({ text: s.name, at: onPath(s.d), off: s.label, on: drawn >= s.d - 0.01 ? 1 : 0, size: 30, color: "#c8f8ff" }));
  const lookout = groups[2].people[0];
  return (
    <AbsoluteFill>
      <Background />
      <Stage camera={[0, CLIMB_CAM.y, CLIMB_CAM.z]} look={[0, CLIMB_CAM.y, 0]} fov={CLIMB_CAM.fov}>
        <Peak pts={[[-5.2, -2.5], [-0.95, 1.55], [3.1, -2.5]]} />
        <Peak pts={[[-2.6, -2.5], [2.05, 2.35], [6.2, -2.5]]} />
        <Drawn edges={PATH.slice(1).map((p, n) => [PATH[n], p] as [THREE.Vector2, THREE.Vector2])} drawn={drawn} z={0.05} width={0.028} />
        {STATIONS.map((s, n) => {
          if (drawn < s.d - 0.01) return null;
          const at = onPath(s.d);
          return (
            <group key={n} position={[at.x, at.y, 0.06]}>
              <mesh><sphereGeometry args={[0.065, 20, 14]} /><meshBasicMaterial color="#c8f8ff" toneMapped={false} /></mesh>
              <Glow size={0.5} opacity={0.6} />
            </group>
          );
        })}
        {groups.map(({ g, people, dim, lit, walking }, n) => (
          <group key={n}>
            {people.map((at, k) => <Person key={k} color={g.color} dim={dim} at={at} lift={walking ? Math.abs(Math.sin(f * 0.45 + k)) * 0.03 : 0} />)}
            {lit ? <Glow size={1.3} opacity={0.4} color={g.color} position={[people[1].x, people[1].y + 0.2, 0.1]} /> : null}
          </group>
        ))}
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <Glow key={n} size={3.4} opacity={0.2 * fog} color="#cfdcff" position={[-3.4 + n * 1.4 + Math.sin(f * 0.012 + n) * 0.4, GROUND + 0.1 + (n % 2) * 0.45, 0.6]} />
        ))}
        <group position={[PATH[3].x, PATH[3].y, 0.1]} scale={Math.max(0.0001, flag)}>
          <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[0.012, 0.012, 0.56, 8]} /><meshBasicMaterial color="#e8eeff" /></mesh>
          <mesh position={[0.15, 0.46, 0]}><planeGeometry args={[0.3, 0.18]} /><meshBasicMaterial color="#d92a2e" side={THREE.DoubleSide} /></mesh>
        </group>
        <Glow size={2.4} opacity={0.3 * end} position={[PATH[3].x, PATH[3].y, 0]} />
      </Stage>
      {labels.map((l, n) => {
        const p = screen(l.at.clone().add(new THREE.Vector2(l.off[0], l.off[1])));
        return (
          <div key={n} style={{
            position: "absolute", left: p.left, top: p.top, transform: "translate(-50%, -50%)", fontFamily: FONT, fontWeight: 800,
            fontSize: l.size ?? 34, color: l.color, opacity: l.on, whiteSpace: "nowrap", textShadow: "0 0 18px rgb(0 0 0 / .55)",
          }}>{l.text}</div>
        );
      })}
      <div style={{
        position: "absolute", left: screen(lookout).left + 30, top: screen(lookout).top - 170, background: "#fff", color: "#0b1f5c",
        fontFamily: FONT, fontWeight: 800, fontSize: 32, padding: "12px 22px", borderRadius: 22, opacity: move(f, [522, 534], 0, 1),
        boxShadow: "0 16px 40px rgb(0 0 0 / .35)", whiteSpace: "nowrap",
      }}>Let's talk!</div>
    </AbsoluteFill>
  );
};

const PLACES = [
  { name: "Our website", note: "They welcome every visitor", x: 330, y: 330 },
  { name: "Our products", note: "Help inside every screen", x: 290, y: 590 },
  { name: "Support", note: "Help articles and onboarding", x: 330, y: 850 },
  { name: "Events", note: "Booths, clips and gifts", x: 1590, y: 330 },
  { name: "Inside Inovaare", note: "Onboarding and Teams stickers", x: 1630, y: 590 },
  { name: "Videos", note: "Every product video ends with them", x: 1590, y: 850 },
];

/** The twins, as the logo, with the places they will appear around them. */
export const Beyond: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <group position={[0, -0.3, 0]} scale={0.95}>
          <Twin i={0} pose={add(idle(f, 0), walk(f, 0), { look: [Math.sin(f * 0.05) * 0.8, 0] })} />
          <Twin i={1} pose={add(idle(f, 1), { look: [Math.sin(f * 0.05) * 0.8, 0], glow: pulse(f % 90, 0, 90) })} />
          <Glow size={4} opacity={0.22} position={[0, 0.7, -0.6]} />
        </group>
        <Shadow x={0} y={-0.32} w={3.4} d={1} />
      </Stage>
      {PLACES.map((p, n) => {
        const show = move(f, [15 + n * 26, 35 + n * 26], 0, 1, Easing.out(Easing.back(1.5)));
        return (
          <div key={n} style={{
            position: "absolute", left: p.x, top: p.y, width: 360, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * show})`, opacity: show,
            background: "rgb(255 255 255 / .1)", border: "1px solid rgb(255 255 255 / .22)", borderRadius: 26, padding: "22px 28px",
            fontFamily: FONT, color: "#fff", boxShadow: "0 18px 50px rgb(0 0 0 / .3)", backdropFilter: "blur(10px)",
          }}>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <svg viewBox="0 0 1704 1069" width="58" height="36"><path d="M0 1069L641 128L1282 1066H1094L644 410L190 1069H0Z" fill="#e3262e" /><path d="M422 941L1063 0L1704 938H1538L1066 282L612 941H422Z" fill="#ff6b66" /></svg>
              <div style={{ fontSize: 36, fontWeight: 800 }}>{p.name}</div>
            </div>
            <div style={{ fontSize: 26, color: "#c9d4f5", marginTop: 6 }}>{p.note}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
