// The animated scenes of the leadership presentation (presentation.html). Each is rendered to a clip by render.ts.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { CYAN, Glow, NAMES, PEAKS, Shadow, Shine, Sparks, Stage, Twin, type Pose } from "./twins";

export const NAVY = "radial-gradient(120% 120% at 70% 30%, #1d2b5e 0%, #0b1f5c 55%, #071338 100%)";
export const FONT = "'Source Sans 3 Variable', 'Source Sans 3', sans-serif";
const ease = Easing.inOut(Easing.cubic);
/** A value that moves from a to b between two frames, eased, and holds outside them. */
export const move = (f: number, [f0, f1]: [number, number], a: number, b: number, e = ease) =>
  interpolate(f, [f0, f1], [a, b], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
/** 0 outside the frames, rising to 1 and back. */
export const pulse = (f: number, f0: number, f1: number) => (f <= f0 || f >= f1 ? 0 : Math.sin(((f - f0) / (f1 - f0)) * Math.PI));
/** Feet that step, for a twin that walks. */
export const walk = (f: number, on: number): Pose => {
  const s = Math.sin(f * 0.5);
  return { liftL: Math.max(0, s) * 0.25 * on, liftR: Math.max(0, -s) * 0.25 * on, y: Math.abs(s) * 0.03 * on };
};
export const add = (...poses: Pose[]): Pose => poses.reduce((a, p) => {
  const out: Pose = { ...a, ...p };
  for (const k of ["x", "y", "z", "rotX", "rotY", "rotZ", "liftL", "liftR"] as const) if (a[k] !== undefined && p[k] !== undefined) out[k] = a[k]! + p[k]!;
  return out;
}, {});
/** The slow breathing of a twin at rest; it repeats every three seconds, so a clip can loop on it. */
export const idle = (f: number, i: number): Pose => ({ y: 0.015 * Math.sin((2 * Math.PI * f) / 90 + i * 1.3) });

export const Background: React.FC = () => <AbsoluteFill style={{ background: NAVY }} />;

/** The twins walk in, step into place and become the logo, then open their eyes and say hello. Loops from 5 s. */
export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const inA = move(f, [0, 66], -3.4, 0, Easing.out(Easing.cubic)), inB = move(f, [8, 74], 3.2, 0, Easing.out(Easing.cubic));
  const walking = (from: number, to: number) => move(f, [from, to], 1, 0);
  const eyes = f < 80 ? 1 : f < 92 ? move(f, [80, 92], 1, 0) : f < 126 ? 0 : move(f, [126, 138], 0, 1);
  const hop = pulse(f, 126, 146) * 0.12;
  const look: [number, number] = [0.6 * Math.sin((2 * Math.PI * f) / 90), 0];
  const a = add({ x: inA }, walk(f, walking(50, 66)), idle(f, 0), { y: hop, eyes, look, liftL: pulse(f, 128, 150) * 0.5 });
  const b = add({ x: inB }, walk(f, walking(58, 74)), idle(f, 1), { y: hop, eyes, look, glow: pulse(f, 130, 150) });
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <Shine amount={pulse(f, 92, 126)} />
        <group position={[1.35, -0.25, 0]} scale={1.25}>
          <Twin i={0} pose={a} />
          <Twin i={1} pose={b} />
          <Glow size={4 * pulse(f, 92, 126)} opacity={0.35 * pulse(f, 92, 126)} position={[0, 0.7, -0.4]} />
        </group>
        <Shadow x={1.35} y={-0.27} w={4.2} d={1.2} />
      </Stage>
    </AbsoluteFill>
  );
};

export const Bubble: React.FC<{ name?: string; text: string; show: number; left: number; top: number; width: number; tail: "left" | "right" | "none" }> = ({ name, text, show, left, top, width, tail }) => (
  <div
    style={{
      position: "absolute", left, top, width, opacity: show, transform: `translateY(${(1 - show) * 24}px) scale(${0.92 + show * 0.08})`,
      background: "#fff", color: "#0b1f5c", borderRadius: 30, padding: "24px 34px 28px", fontFamily: FONT, boxShadow: "0 24px 60px rgb(0 0 0 / .35)",
    }}
  >
    {name ? <div style={{ fontSize: 28, fontWeight: 800, color: "#d92a2e", marginBottom: 4 }}>{name}</div> : null}
    <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.15 }}>{text}</div>
    {tail === "none" ? null : (
      <div style={{ position: "absolute", bottom: -16, [tail === "left" ? "left" : "right"]: 56, width: 34, height: 34, background: "#fff", transform: "rotate(45deg)", borderRadius: 6 }} />
    )}
  </div>
);

/** Adi and Aco introduce themselves, one after the other, then together. */
export const Hello: React.FC = () => {
  const f = useCurrentFrame();
  const fwdA = move(f, [15, 30], 0, 0.4) - move(f, [120, 135], 0, 0.4), fwdB = move(f, [140, 155], 0, 0.4) - move(f, [250, 265], 0, 0.4);
  const talkA = f >= 32 && f < 118, talkB = f >= 157 && f < 248, together = f >= 272 && f < 340;
  const a = add(idle(f, 0), {
    x: -0.35, z: fwdA, y: pulse(f, 15, 32) * 0.1 + pulse(f, 272, 292) * 0.12, talk: talkA || (together && f < 310),
    rotY: move(f, [150, 162], 0, 0.42) - move(f, [250, 262], 0, 0.42), liftL: pulse(f, 290, 340) * 0.55, look: [talkB ? 0.9 : 0, 0],
  });
  const b = add(idle(f, 1), {
    x: 0.35, z: fwdB, y: pulse(f, 140, 157) * 0.1 + pulse(f, 272, 292) * 0.12, talk: talkB || (together && f < 310),
    rotY: -move(f, [25, 37], 0, 0.42) + move(f, [120, 132], 0, 0.42), liftR: pulse(f, 290, 340) * 0.55, look: [talkA ? -0.9 : 0, 0],
    glow: talkB ? Math.abs(Math.sin(f * 0.2)) : 0,
  });
  const show = (f0: number, f1: number) => Math.min(move(f, [f0, f0 + 10], 0, 1), move(f, [f1 - 10, f1], 1, 0));
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <group position={[0.9, -0.25, 0]} scale={1.2}>
          <Twin i={0} pose={a} />
          <Twin i={1} pose={b} />
        </group>
        <Shadow x={0.9} y={-0.27} w={4.4} d={1.3} />
      </Stage>
      <Bubble name={NAMES[0]} text={`Hi, I'm ${NAMES[0]}. I live on ${PEAKS[0]}, and I help you get it right.`} show={show(30, 130)} left={420} top={150} width={600} tail="right" />
      <Bubble name={NAMES[1]} text={`And I'm ${NAMES[1]}. I live on ${PEAKS[1]}, and I help you prove it.`} show={show(155, 258)} left={1150} top={20} width={560} tail="left" />
      <Bubble text="Together, we're the Summit Twins." show={show(274, 348)} left={760} top={50} width={720} tail="none" />
    </AbsoluteFill>
  );
};

/** Adi turns into an arrow to the next step; Aco flips into a tick. Then they turn back. */
export const Shapes: React.FC = () => {
  const f = useCurrentFrame();
  const arrow = move(f, [30, 70], 0, 1) - move(f, [262, 296], 0, 1);
  const tick = move(f, [140, 185], 0, 1) - move(f, [262, 296], 0, 1);
  const nudge = arrow > 0.99 ? Math.max(0, Math.sin((f - 70) * 0.25)) * 0.12 : 0;
  const a: Pose = add(idle(f, 0), { x: -0.55 + nudge, y: -0.3 * arrow, rotZ: (-Math.PI / 2) * arrow, eyes: 1 - Math.min(1, arrow * 2.5) });
  const b: Pose = add(idle(f, 1), { x: 0.6, y: -0.95 * tick, rotZ: (Math.PI + 0.3) * tick, lenR: 1 - 0.45 * tick, eyes: 1 - Math.min(1, tick * 2.5), glow: tick });
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <group position={[0.55, -0.25, 0]} scale={1.05}>
          <Twin i={0} pose={a} />
          <Twin i={1} pose={b} />
          <Glow size={2.2 * arrow} opacity={0.22 * arrow} position={[-0.3, 0.9, -0.3]} />
          <Glow size={2.4 * tick} opacity={0.3 * tick} position={[0.9, 0.7, -0.3]} />
          <Sparks at={[0.9, 0.6, 0.3]} t={(f - 185) / 30} seed="tick" />
        </group>
        <Shadow x={0.55} y={-0.27} w={4.4} d={1.3} opacity={1 - 0.6 * Math.max(arrow, tick)} />
      </Stage>
    </AbsoluteFill>
  );
};

/** The twins jump, high-five where the peaks cross, and land as the logo. Then they step apart again. */
export const HighFive: React.FC = () => {
  const f = useCurrentFrame();
  const gap = f < 200 ? move(f, [58, 92], 0.7, 0, Easing.inOut(Easing.quad)) : move(f, [200, 252], 0, 0.7);
  const jump = pulse(f, 58, 98) * 0.38 - pulse(f, 40, 58) * 0.04;
  const lean = pulse(f, 62, 96) * 0.28;
  const stepping = f >= 200 && f < 252 ? 1 : 0;
  const faceEach = f < 58 || f >= 252 ? 0.35 : 0;
  const a = add(idle(f, 0), walk(f, stepping), { x: -gap, y: jump, rotZ: -lean, rotY: faceEach, look: [f < 58 ? 0.8 : 0, 0] });
  const b = add(idle(f, 1), walk(f + 6, stepping), { x: gap, y: jump, rotZ: lean, rotY: -faceEach, look: [f < 58 ? -0.8 : 0, 0], glow: pulse(f, 100, 190) });
  const contact = new THREE.Vector3(0.02, 0.62 + 0.38, 0.15);
  return (
    <AbsoluteFill>
      <Background />
      <Stage>
        <Shine amount={pulse(f, 92, 135)} />
        <group position={[0.9, -0.25, 0]} scale={1.2}>
          <Twin i={0} pose={a} />
          <Twin i={1} pose={b} />
          <Sparks at={[contact.x, contact.y, contact.z]} t={(f - 76) / 26} seed="five" count={34} />
          <Glow size={4 * pulse(f, 92, 135)} opacity={0.3 * pulse(f, 92, 135)} position={[0, 0.7, -0.4]} />
        </group>
        <Shadow x={0.9} y={-0.27} w={4.4} d={1.3} opacity={1 - jump} />
      </Stage>
    </AbsoluteFill>
  );
};

/** The idea for Elevate: the course is a climb. Adi walks the learner up through the lessons; at the valley Adi
 * hands over to Aco, who climbs to the summit through the final quiz, where the certificate waits. */
export const PATH = [new THREE.Vector2(-3.3, -0.75), new THREE.Vector2(-0.95, 1.2), new THREE.Vector2(0.15, 0.3), new THREE.Vector2(2.05, 2.0)];
export const along = (a: number, b: number, t: number) => PATH[a].clone().lerp(PATH[b], t);
export const CLIMB_CAM = { z: 7.6, y: 0.82, fov: 30 };
export const screen = (p: THREE.Vector2) => {
  const half = CLIMB_CAM.z * Math.tan((CLIMB_CAM.fov / 2) * (Math.PI / 180));
  return { left: ((p.x / (half * (16 / 9)) + 1) / 2) * 1920, top: ((1 - (p.y - CLIMB_CAM.y) / half) / 2) * 1080 };
};
const STOPS = [
  { at: along(0, 1, 0.28), name: "Lesson" }, { at: along(0, 1, 0.52), name: "Lesson" }, { at: along(0, 1, 0.76), name: "Lesson" },
  { at: PATH[1], name: "Knowledge check" }, { at: PATH[2], name: "Hand-over" }, { at: along(2, 3, 0.5), name: "Final quiz" },
  { at: PATH[3], name: "Certificate" },
];
const Segment: React.FC<{ a: THREE.Vector2; b: THREE.Vector2; lit: number }> = ({ a, b, lit }) => {
  const len = a.distanceTo(b), mid = a.clone().lerp(b, 0.5), angle = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
  return (
    <group position={[mid.x, mid.y, 0]} rotation={[0, 0, angle]}>
      <mesh>
        <cylinderGeometry args={[0.022, 0.022, len, 8]} />
        <meshBasicMaterial color="#2c4aa8" toneMapped={false} />
      </mesh>
      {lit > 0 ? (
        <mesh position={[0, -len / 2 + (len * lit) / 2, 0.01]}>
          <cylinderGeometry args={[0.03, 0.03, len * lit, 8]} />
          <meshBasicMaterial color={CYAN} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};
export const Peak: React.FC<{ pts: [number, number][] }> = ({ pts }) => {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return (
    <mesh position={[0, 0, -0.4]}>
      <shapeGeometry args={[shape]} />
      <meshBasicMaterial color="#173a96" transparent opacity={0.35} />
    </mesh>
  );
};

/** `caption: false` leaves out the words at the bottom, for the story, which has words of its own. */
export const Climb: React.FC<{ caption?: boolean }> = ({ caption = true }) => {
  const f = useCurrentFrame();
  // Adi climbs to the first summit, then down to the valley; Aco climbs from the valley to the top.
  const up1 = move(f, [30, 200], 0, 1, Easing.inOut(Easing.sin)), down = move(f, [212, 262], 0, 1, Easing.inOut(Easing.sin));
  const up2 = move(f, [300, 420], 0, 1, Easing.inOut(Easing.sin));
  const allyAt = down > 0 ? along(1, 2, down).add(new THREE.Vector2(-0.22 * down, 0)) : along(0, 1, up1);
  const apexAt = up2 > 0 ? along(2, 3, up2) : PATH[2].clone().add(new THREE.Vector2(0.28, 0));
  const allyWalking = (f > 30 && f < 200) || (f > 212 && f < 262) ? 1 : 0, apexWalking = f > 300 && f < 420 ? 1 : 0;
  const cert = move(f, [420, 440], 0, 1, Easing.out(Easing.back(1.6)));
  const cheer = f > 425 ? Math.abs(Math.sin((f - 425) * 0.18)) * 0.15 : 0;
  const ally = add(walk(f, allyWalking), idle(f, 0), {
    y: pulse(f, 200, 212) * 0.15 + pulse(f, 272, 290) * 0.12 + cheer,
    rotY: f < 262 ? 0.35 : 0.5, look: [f > 262 && f < 300 ? 1 : 0.3, 0], talk: f > 268 && f < 296,
  });
  const apex = add(walk(f + 4, apexWalking), idle(f, 1), {
    y: pulse(f, 272, 290) * 0.12 + cheer, rotY: f < 300 ? -0.5 : 0.35, look: [f < 300 ? -1 : 0.3, 0], glow: f > 300 ? 0.4 + 0.6 * Math.abs(Math.sin(f * 0.15)) : 0,
    talk: f > 276 && f < 298,
  });
  // On a slope one foot would hang in the air, so a walking twin leans into the hill and sinks a little.
  const slope = (n: number) => Math.atan2(PATH[n + 1].y - PATH[n].y, PATH[n + 1].x - PATH[n].x);
  const allySlope = down > 0 && down < 1 ? slope(1) : up1 > 0 && up1 < 1 ? slope(0) : 0, apexSlope = up2 > 0 && up2 < 1 ? slope(2) : 0;
  ally.rotZ = (ally.rotZ ?? 0) + allySlope * 0.5; ally.y = (ally.y ?? 0) - 0.12 * Math.abs(Math.sin(allySlope)) - (up1 >= 1 && down === 0 ? 0.08 : 0);
  apex.rotZ = (apex.rotZ ?? 0) + apexSlope * 0.5; apex.y = (apex.y ?? 0) - 0.12 * Math.abs(Math.sin(apexSlope)) - (up2 >= 1 ? 0.2 : 0);
  const reached = (n: number) => [up1 >= 0.28, up1 >= 0.52, up1 >= 0.76, up1 >= 1, down >= 1 && f > 280, up2 >= 0.5, up2 >= 1][n];
  const lit = [up1, down, up2];
  return (
    <AbsoluteFill>
      <Background />
      <Stage camera={[0, CLIMB_CAM.y, CLIMB_CAM.z]} look={[0, CLIMB_CAM.y, 0]} fov={CLIMB_CAM.fov}>
        <Peak pts={[[-5.2, -2.5], [-0.95, 1.55], [3.1, -2.5]]} />
        <Peak pts={[[-2.6, -2.5], [2.05, 2.35], [6.2, -2.5]]} />
        {PATH.slice(1).map((b, n) => <Segment key={n} a={PATH[n]} b={b} lit={lit[n]} />)}
        {STOPS.map((s, n) => (
          <group key={n} position={[s.at.x, s.at.y, 0.05]}>
            <mesh scale={reached(n) ? 0.07 : 0.05}>
              <sphereGeometry args={[1, 20, 14]} />
              <meshBasicMaterial color={reached(n) ? "#c8f8ff" : "#3a5cc0"} toneMapped={false} />
            </mesh>
            {reached(n) ? <Glow size={0.5} opacity={0.6} /> : null}
          </group>
        ))}
        <group position={[allyAt.x, allyAt.y, 0.2]}><Twin i={0} solo pose={{ ...ally, scale: 0.4 }} /></group>
        <group position={[apexAt.x, apexAt.y, 0.2]}><Twin i={1} solo pose={{ ...apex, scale: 0.4 }} /></group>
        <Sparks at={[PATH[2].x + 0.05, PATH[2].y + 0.35, 0.3]} t={(f - 282) / 22} seed="hand" count={18} />
        <group position={[PATH[3].x + 0.8, PATH[3].y - 0.1, 0.3]} scale={cert * 0.9} rotation={[0, 0, -0.08]}>
          <mesh><planeGeometry args={[0.62, 0.44]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
          {[0.1, 0.02, -0.06].map((y, n) => (
            <mesh key={n} position={[-0.06, y, 0.005]}><planeGeometry args={[n === 0 ? 0.36 : 0.3, n === 0 ? 0.045 : 0.025]} /><meshBasicMaterial color={n === 0 ? "#0b1f5c" : "#9aa8cc"} /></mesh>
          ))}
          <mesh position={[0.2, -0.13, 0.01]}><circleGeometry args={[0.07, 24]} /><meshBasicMaterial color="#d92a2e" /></mesh>
        </group>
        <Sparks at={[PATH[3].x + 0.8, PATH[3].y - 0.1, 0.3]} t={(f - 424) / 30} seed="cert" />
      </Stage>
      {STOPS.map((s, n) => {
        if (n === 1 || n === 0) return null;
        const p = screen(s.at), on = reached(n);
        const label = n === 2 ? "Lessons" : s.name;
        return (
          <div key={n} style={{
            position: "absolute", left: p.left + (n === 6 ? -230 : n === 2 ? -170 : 22), top: p.top + (n === 4 ? 26 : n === 6 ? -24 : -54), fontFamily: FONT, fontSize: 32, fontWeight: 700,
            color: on ? "#ffffff" : "#8ea2dc", whiteSpace: "nowrap", textShadow: on ? "0 0 18px rgb(95 227 251 / .6)" : "none",
          }}>{label}</div>
        );
      })}
      <div style={{
        position: "absolute", left: 0, right: 0, bottom: 56, textAlign: "center", fontFamily: FONT, fontSize: 40, fontWeight: 700, color: "#fff",
        opacity: caption ? Math.min(1, move(f, [20, 40], 0, 1)) : 0,
      }}>
        {f < 296 ? `${NAMES[0]} guides the learner through the lessons` : `${NAMES[1]} checks, and leads to the certificate`}
      </div>
    </AbsoluteFill>
  );
};
