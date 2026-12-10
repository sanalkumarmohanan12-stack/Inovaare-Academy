// The Summit Twins, Adi and Aco, in 3D for Remotion: each is one of the two Inovaare peaks, with a face. Adi lives on
// Adam, the lower peak (after Mount Adams); Aco on Acon, the higher one (after Aconcagua). Everything moves
// from the frame number, never from a clock, so every render of a frame is the same.
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { continueRender, delayRender, random, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const NAMES = ["Adi", "Aco"] as const;
/** The peaks they live on. */
export const PEAKS = ["Adam", "Acon"] as const;

export const P1 = [[0, 1069], [641, 128], [1282, 1066], [1094, 1066], [644, 410], [190, 1069]];
export const P2 = [[422, 941], [1063, 0], [1704, 938], [1538, 938], [1066, 282], [612, 941]];
const S = 2.2 / 1704;
export const DEPTH = 0.22;
/** The logo's units to the scene's, with the middle of the whole logo at x = 0 and its foot at y = 0. */
export const pt = ([x, y]: number[]) => new THREE.Vector2((x - 852) * S, (1069 - y) * S);
export const CYAN = "#5fe3fb";

const MAT = {
  red: new THREE.MeshPhysicalMaterial({ color: "#d41520", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: "#ff3b30", emissiveIntensity: 0 }),
  white: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.15, clearcoat: 1 }),
  ink: new THREE.MeshPhysicalMaterial({ color: "#0b1f5c", roughness: 0.2, clearcoat: 1 }),
  lit: new THREE.MeshBasicMaterial({ color: "#c8f8ff", toneMapped: false }),
};

function radial(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) r.addColorStop(o, col);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let textures: { glow: THREE.Texture; shadow: THREE.Texture } | null = null;
const tex = () =>
  (textures ??= {
    glow: radial([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.55)"], [1, "rgba(255,255,255,0)"]]),
    shadow: radial([[0, "rgba(3,8,30,.55)"], [1, "rgba(3,8,30,0)"]]),
  });

/** One peak's pieces: its two legs, which turn at the hinge under the summit, and where its face goes. */
const PARTS = [P1, P2].map((P) => {
  const H = pt([(P[1][0] + P[4][0]) / 2, (P[1][1] + P[4][1]) / 2]);
  const legs = [[P[0], P[1], P[4], P[5]], [P[1], P[2], P[3], P[4]]].map((poly) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(pt)), {
      depth: DEPTH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 1,
    });
    geo.translate(-H.x, -H.y, -DEPTH / 2);
    return geo;
  });
  const apex = pt(P[1]).sub(H);
  return {
    H, legs, apex,
    foot: pt(P[0]).y - H.y,
    eyeY: pt([0, P[1][1] + 190]).y - H.y,
    mouthY: pt([0, P[4][1] + 40]).y - H.y - 0.06,
  };
});
const SPHERE = new THREE.SphereGeometry(1, 32, 20);
const SMILE = new THREE.TorusGeometry(0.07, 0.018, 10, 32, Math.PI);

export type Pose = {
  x?: number; y?: number; z?: number; rotX?: number; rotY?: number; rotZ?: number; scale?: number;
  /** How far each leg is lifted, in radians. */
  liftL?: number; liftR?: number;
  /** How long each leg is, 1 being normal. */
  lenL?: number; lenR?: number;
  talk?: boolean; eyes?: number; look?: [number, number]; glow?: number;
};

/**
 * One twin. Without `solo` it stands where its peak is in the logo, so the two twins with no offsets make the logo;
 * with `solo` its feet are at the origin.
 */
export const Twin: React.FC<{ i: 0 | 1; pose?: Pose; solo?: boolean }> = ({ i, pose = {}, solo }) => {
  const frame = useCurrentFrame();
  const p = PARTS[i];
  const base = solo ? new THREE.Vector3(-p.apex.x * (pose.scale ?? 1), -p.foot * (pose.scale ?? 1), 0) : new THREE.Vector3(p.H.x, p.H.y, 0);
  const blinking = (frame + i * 41) % 132 < 4 ? 0.12 : 1;
  const eyes = (pose.eyes ?? 1) * blinking;
  const [lx, ly] = pose.look ?? [0, 0];
  const front = DEPTH / 2 + 0.035;
  const open = pose.talk ? 0.15 + 0.55 * Math.abs(Math.sin(frame * 0.45) * Math.cos(frame * 0.16)) : 0;
  return (
    <group
      position={[base.x + (pose.x ?? 0), base.y + (pose.y ?? 0), pose.z ?? 0]}
      rotation={[pose.rotX ?? 0, pose.rotY ?? 0, pose.rotZ ?? 0]}
      scale={pose.scale ?? 1}
    >
      {p.legs.map((geo, n) => (
        <group key={n} rotation={[0, 0, n === 0 ? -(pose.liftL ?? 0) : pose.liftR ?? 0]} scale={(n === 0 ? pose.lenL : pose.lenR) ?? 1}>
          <mesh geometry={geo} material={MAT.red} />
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[p.apex.x + s * 0.068, p.eyeY, front]} scale={[1, Math.max(0.001, eyes), 1]}>
          <mesh geometry={SPHERE} material={MAT.white} scale={[0.062, 0.07, 0.025]} />
          <group position={[lx * 0.026, ly * 0.02, 0.022]}>
            <mesh geometry={SPHERE} material={MAT.ink} scale={[0.032, 0.037, 0.012]} />
            <mesh geometry={SPHERE} material={MAT.white} position={[0.011, 0.014, 0.01]} scale={0.009} />
          </group>
        </group>
      ))}
      {pose.talk ? (
        <mesh geometry={SPHERE} material={MAT.ink} position={[p.apex.x, p.mouthY + 0.014, front - 0.005]} scale={[0.045, 0.07 * open, 0.014]} />
      ) : (
        <mesh geometry={SMILE} material={MAT.ink} position={[p.apex.x, p.mouthY + 0.056, front - 0.005]} rotation={[0, 0, Math.PI]} scale={[1, Math.max(0.001, pose.eyes ?? 1), 1]} />
      )}
      {i === 1 ? (
        <group position={[p.apex.x, p.apex.y + 0.08, 0]}>
          <mesh geometry={SPHERE} material={MAT.lit} scale={0.06 * (1 + (pose.glow ?? 0) * 0.5)} />
          <Glow size={0.36 + (pose.glow ?? 0) * 0.3} opacity={0.5 + (pose.glow ?? 0) * 0.4} />
        </group>
      ) : null}
    </group>
  );
};

export const Glow: React.FC<{ size: number; opacity: number; color?: string; position?: [number, number, number] }> = ({ size, opacity, color = CYAN, position }) => (
  <sprite scale={[size, size, 1]} position={position}>
    <spriteMaterial map={tex().glow} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
  </sprite>
);

export const Shadow: React.FC<{ x?: number; y?: number; w?: number; d?: number; opacity?: number }> = ({ x = 0, y = 0, w = 3.6, d = 1.4, opacity = 1 }) => (
  <mesh position={[x, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, d, 1]}>
    <planeGeometry args={[1, 1]} />
    <meshBasicMaterial map={tex().shadow} transparent opacity={opacity} depthWrite={false} />
  </mesh>
);

/** A burst of sparks, `t` going from 0 to 1. */
export const Sparks: React.FC<{ at: [number, number, number]; t: number; seed: string; count?: number }> = ({ at, t, seed, count = 26 }) => {
  if (t <= 0 || t >= 1) return null;
  return (
    <group position={at}>
      {Array.from({ length: count }, (_, n) => {
        const a = random(`${seed}a${n}`) * Math.PI * 2, b = (random(`${seed}b${n}`) - 0.5) * 1.6;
        const r = (0.25 + random(`${seed}r${n}`) * 0.6) * Math.sqrt(t);
        return (
          <mesh key={n} geometry={SPHERE} material={MAT.lit} position={[Math.cos(a) * r, Math.sin(a) * r, b * r * 0.4]} scale={0.022 * (1 - t)} />
        );
      })}
      <Glow size={1.6 * Math.sin(Math.PI * t)} opacity={0.7 * (1 - t)} />
    </group>
  );
};

/** Turns on the red glass's own light, for the moment the twins lock into the logo. */
export const Shine: React.FC<{ amount: number }> = ({ amount }) => {
  MAT.red.emissiveIntensity = amount * 0.6;
  return null;
};

const Setup: React.FC<{ look: [number, number, number]; exposure: number }> = ({ look, exposure }) => {
  const { gl, scene, camera } = useThree();
  const [handle] = useState(() => delayRender("Lighting the twins"));
  useLayoutEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
    camera.lookAt(...look);
    continueRender(handle);
  }, [gl, scene, camera, look, exposure, handle]);
  return null;
};

/** The 3D stage every scene uses: camera, lights and the room the glass reflects. */
export const Stage: React.FC<{ children: ReactNode; camera?: [number, number, number]; look?: [number, number, number]; fov?: number; exposure?: number }> = ({
  children, camera = [0, 0.75, 6.2], look = [0, 0.65, 0], fov = 30, exposure = 0.95,
}) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} camera={{ fov, position: camera }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}>
      <Setup look={look} exposure={exposure} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} />
      <directionalLight position={[-3, 2, -4]} intensity={1.2} color="#7fe8ff" />
      {children}
    </ThreeCanvas>
  );
};
