"use client";

import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type JSX } from "react";
import * as THREE from "three";
import type { Surface } from "@/lib/types";

export type DecoProps = {
  lit: boolean;
  seed: number;
  ghost?: boolean;
  /** Distance from the trunk axis (tree items), so garlands can wrap the tree. */
  axisDist?: number;
};
type Deco = (p: DecoProps) => JSX.Element;

const GOLD = "#e8b83a";
const LIGHT_COLOURS = ["#ff4d4d", "#ffd23f", "#4cc9f0", "#7ae582", "#f78cff"];

/** One material helper so ghosts (placement previews) are see-through everywhere. */
function Mat({
  color,
  metal = 0,
  rough = 0.55,
  glow = 0,
  ghost,
  flat,
  map,
}: {
  color: string;
  metal?: number;
  rough?: number;
  glow?: number;
  ghost?: boolean;
  flat?: boolean;
  map?: THREE.Texture;
}) {
  return (
    <meshStandardMaterial
      color={color}
      metalness={metal}
      roughness={rough}
      emissive={glow > 0 ? color : "#000000"}
      emissiveIntensity={glow}
      toneMapped={glow <= 1}
      transparent={!!ghost}
      opacity={ghost ? 0.45 : 1}
      depthWrite={!ghost}
      flatShading={flat}
      map={map}
    />
  );
}

// ---------- tree ornaments ----------

const bauble =
  (color: string): Deco =>
  ({ ghost }) => (
    <group>
      <mesh castShadow={!ghost}>
        <sphereGeometry args={[0.17, 32, 24]} />
        <Mat color={color} metal={0.75} rough={0.16} ghost={ghost} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.045, 0.05, 0.06, 12]} />
        <Mat color={GOLD} metal={0.9} rough={0.3} ghost={ghost} />
      </mesh>
      <mesh position={[0, 0.225, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.025, 0.008, 6, 12]} />
        <Mat color={GOLD} metal={0.9} rough={0.3} ghost={ghost} />
      </mesh>
    </group>
  );

const Light: Deco = ({ lit, seed, ghost }) => {
  const c = LIGHT_COLOURS[seed % LIGHT_COLOURS.length];
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  const phase = (seed % 100) / 15;
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.emissiveIntensity = lit ? 3 + 1.6 * Math.sin(clock.elapsedTime * 2.2 + phase) : 0.08;
    }
  });
  return (
    <group>
      <mesh position={[0, 0.02, 0]} scale={[1, 1.35, 1]}>
        <sphereGeometry args={[0.065, 16, 12]} />
        <meshStandardMaterial
          ref={ref}
          color={c}
          emissive={c}
          emissiveIntensity={lit ? 3 : 0.08}
          toneMapped={false}
          roughness={0.3}
          transparent={!!ghost}
          opacity={ghost ? 0.45 : 1}
        />
      </mesh>
      <mesh position={[0, 0.115, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.05, 8]} />
        <Mat color="#2f4a2f" ghost={ghost} />
      </mesh>
    </group>
  );
};

function starShape(R: number, r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = rad * Math.cos(a);
    const y = rad * Math.sin(a);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

const Star: Deco = ({ lit, ghost }) => {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(starShape(0.34, 0.14), {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);
  // always face the viewer, so it never goes edge-on when you orbit
  return (
    <Billboard>
      <mesh geometry={geo} castShadow={!ghost}>
        <Mat color="#ffd447" metal={0.4} rough={0.25} glow={lit ? 2.2 : 0.15} ghost={ghost} />
      </mesh>
    </Billboard>
  );
};

/** A garland that drapes around the tree: an arc about the trunk that sags in the middle. */
const Tinsel: Deco = ({ lit, ghost, axisDist = 1 }) => {
  const { tube, beads } = useMemo(() => {
    const span = Math.min(0.9, 0.55 / Math.max(axisDist, 0.3)); // radians either side
    const sag = 0.22;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = (t * 2 - 1) * span;
      const dy = -sag * (1 - (t * 2 - 1) ** 2);
      // cone gets wider lower down (slope ~1), so push sagging points further out
      const r = axisDist + 0.02 + Math.abs(dy) * 1.05;
      pts.push(new THREE.Vector3(r * Math.sin(a), dy + 0.06, r * Math.cos(a) - axisDist));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return {
      tube: new THREE.TubeGeometry(curve, 64, 0.038, 7, false),
      beads: [0.12, 0.3, 0.5, 0.7, 0.88].map((t) => curve.getPoint(t)),
    };
  }, [axisDist]);
  return (
    <group>
      <mesh geometry={tube}>
        <Mat color="#ffd95a" metal={0.95} rough={0.15} glow={lit ? 0.35 : 0} flat ghost={ghost} />
      </mesh>
      {beads.map((p, i) => (
        <mesh key={i} position={p}>
          <icosahedronGeometry args={[0.05, 0]} />
          <Mat color="#fff0b8" metal={0.9} rough={0.1} flat ghost={ghost} />
        </mesh>
      ))}
    </group>
  );
};

function useStripeTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 16;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fffaf2";
    ctx.fillRect(0, 0, 128, 16);
    ctx.fillStyle = "#e03131";
    for (let x = -16; x < 144; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 8, 0);
      ctx.lineTo(x + 14, 0);
      ctx.lineTo(x + 6, 16);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

const CandyCane: Deco = ({ ghost }) => {
  const map = useStripeTexture();
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        [0, -0.28, 0],
        [0, 0.06, 0],
        [0.02, 0.15, 0],
        [0.08, 0.2, 0],
        [0.14, 0.17, 0],
        [0.16, 0.1, 0],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    return new THREE.TubeGeometry(curve, 48, 0.032, 10, false);
  }, []);
  return (
    <mesh geometry={geo} castShadow={!ghost}>
      <Mat color="#ffffff" rough={0.35} map={map} ghost={ghost} />
    </mesh>
  );
};

const Bell: Deco = ({ ghost }) => {
  const geo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0.0, 0.2],
          [0.05, 0.19],
          [0.08, 0.13],
          [0.095, 0.02],
          [0.13, -0.08],
          [0.165, -0.12],
          [0.15, -0.13],
          [0.0, -0.11],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        24,
      ),
    [],
  );
  return (
    <group>
      <mesh geometry={geo} castShadow={!ghost}>
        <Mat color={GOLD} metal={0.85} rough={0.22} ghost={ghost} />
      </mesh>
      <mesh position={[0, -0.15, 0]}>
        <sphereGeometry args={[0.04, 12, 10]} />
        <Mat color="#b8892a" metal={0.8} rough={0.3} ghost={ghost} />
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <torusGeometry args={[0.05, 0.018, 8, 16]} />
        <Mat color="#d62828" rough={0.6} ghost={ghost} />
      </mesh>
    </group>
  );
};

function gingerShape() {
  const s = new THREE.Shape();
  // simple person silhouette, ~0.5 tall, centred
  s.moveTo(0, 0.25);
  s.absarc(0, 0.17, 0.08, Math.PI / 2, Math.PI * 2.5, false);
  s.moveTo(-0.05, 0.1);
  s.lineTo(-0.16, 0.08);
  s.absarc(-0.16, 0.05, 0.03, Math.PI / 2, Math.PI * 1.5, false);
  s.lineTo(-0.06, 0.02);
  s.lineTo(-0.1, -0.2);
  s.absarc(-0.075, -0.21, 0.03, Math.PI, Math.PI * 2, false);
  s.lineTo(0, -0.08);
  s.lineTo(0.045, -0.21);
  s.absarc(0.075, -0.21, 0.03, Math.PI, Math.PI * 2, false);
  s.lineTo(0.06, 0.02);
  s.lineTo(0.16, 0.02);
  s.absarc(0.16, 0.05, 0.03, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0.05, 0.1);
  s.closePath();
  return s;
}

const Gingerbread: Deco = ({ ghost }) => {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(gingerShape(), {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.025);
    return g;
  }, []);
  const icing = (x: number, y: number, c = "#ffffff", r = 0.014) => (
    <mesh position={[x, y, 0.045]}>
      <sphereGeometry args={[r, 8, 6]} />
      <Mat color={c} rough={0.4} ghost={ghost} />
    </mesh>
  );
  return (
    <group>
      <mesh geometry={geo} castShadow={!ghost}>
        <Mat color="#b5651d" rough={0.85} ghost={ghost} />
      </mesh>
      {icing(-0.03, 0.19, "#2b2118")}
      {icing(0.03, 0.19, "#2b2118")}
      {icing(0, 0.04, "#e03131", 0.02)}
      {icing(0, -0.04, "#2f9e44", 0.02)}
    </group>
  );
};

const Snowflake: Deco = ({ lit, ghost }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.4;
  });
  const arm = (a: number) => (
    <group key={a} rotation={[0, 0, a]}>
      <mesh>
        <boxGeometry args={[0.5, 0.032, 0.02]} />
        <Mat color="#eaf6ff" metal={0.2} rough={0.2} glow={lit ? 0.5 : 0.15} ghost={ghost} />
      </mesh>
      {[-0.16, 0.16].map((x) =>
        [-1, 1].map((d) => (
          <mesh key={`${x}${d}`} position={[x + 0.025 * Math.sign(x), 0.035 * d, 0]} rotation={[0, 0, d * Math.sign(x) * 0.8]}>
            <boxGeometry args={[0.09, 0.025, 0.018]} />
            <Mat color="#eaf6ff" metal={0.2} rough={0.2} glow={lit ? 0.5 : 0.15} ghost={ghost} />
          </mesh>
        )),
      )}
    </group>
  );
  return <group ref={ref}>{[0, Math.PI / 3, (2 * Math.PI) / 3].map(arm)}</group>;
};

// ---------- ground ----------

const present =
  (box: string, ribbon: string): Deco =>
  ({ seed, ghost }) => {
    const s = 0.85 + ((seed >> 4) % 30) / 100;
    const tall = 0.32 + ((seed >> 8) % 20) / 100;
    return (
      <group scale={s}>
        <mesh position={[0, tall / 2, 0]} castShadow={!ghost} receiveShadow>
          <boxGeometry args={[0.5, tall, 0.5]} />
          <Mat color={box} rough={0.7} ghost={ghost} />
        </mesh>
        <mesh position={[0, tall / 2, 0]}>
          <boxGeometry args={[0.52, tall + 0.005, 0.08]} />
          <Mat color={ribbon} rough={0.4} metal={0.2} ghost={ghost} />
        </mesh>
        <mesh position={[0, tall / 2, 0]}>
          <boxGeometry args={[0.08, tall + 0.005, 0.52]} />
          <Mat color={ribbon} rough={0.4} metal={0.2} ghost={ghost} />
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * 0.07, tall + 0.05, 0]} rotation={[0, 0, d * 0.5]}>
            <torusGeometry args={[0.065, 0.022, 8, 18]} />
            <Mat color={ribbon} rough={0.4} metal={0.2} ghost={ghost} />
          </mesh>
        ))}
      </group>
    );
  };

export const DECORATIONS: Record<string, Deco> = {
  "bauble-red": bauble("#d62828"),
  "bauble-gold": bauble("#e9b949"),
  "bauble-blue": bauble("#2e6fd8"),
  "bauble-silver": bauble("#d9dee5"),
  light: Light,
  star: Star,
  tinsel: Tinsel,
  "candy-cane": CandyCane,
  bell: Bell,
  gingerbread: Gingerbread,
  snowflake: Snowflake,
  "present-red": present("#d62828", "#f2c94c"),
  "present-green": present("#2f8f46", "#e8e8e8"),
};

/** How far off the surface (along its normal) each item sits, so it doesn't sink in. */
export const SURFACE_OFFSET: Record<Surface, Record<string, number>> = {
  tree: {
    "bauble-red": 0.13,
    "bauble-gold": 0.13,
    "bauble-blue": 0.13,
    "bauble-silver": 0.13,
    light: 0.05,
    star: 0.1,
    tinsel: 0,
    "candy-cane": 0.09,
    bell: 0.13,
    gingerbread: 0.05,
    snowflake: 0.04,
  },
  ground: {
    gingerbread: 0.27,
    snowflake: 0.27,
    "present-red": 0,
    "present-green": 0,
  },
};
