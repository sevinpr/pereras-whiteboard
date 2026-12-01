"use client";

import { Environment, Html, Lightformer, OrbitControls, Stars } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { ItemDef } from "@/lib/scenes";
import type { Item, Surface, Vec3 } from "@/lib/types";
import { DECORATIONS, SURFACE_OFFSET } from "./decorations";

export type SceneProps = {
  items: Item[];
  defs: ItemDef[];
  me: string;
  readOnly: boolean;
  selected: string | null;
  lit: boolean;
  activeId: string | null;
  popover: ReactNode;
  onPlace: (type: string, pos: Vec3, surface: Surface) => void;
  onTapItem: (id: string) => void;
  onDragMove: (id: string, pos: Vec3, surface: Surface) => void;
  onDragEnd: (id: string) => void;
  /** Tap on sky / missed everything. */
  onEmptyTap: () => void;
  /** Tap on the tree or snow with nothing picked in the palette. */
  onSurfaceTap: () => void;
  onBadSpot: (msg: string) => void;
};

const BG = "#0b1730";
const TAP_SLOP = 6; // px of movement before a press counts as a drag

export function seedOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

function surfacePos(type: string, surface: Surface, point: THREE.Vector3, normal: THREE.Vector3): Vec3 {
  const off = SURFACE_OFFSET[surface][type] ?? 0.05;
  const p = point.clone().addScaledVector(normal, off);
  return [r3(p.x), r3(p.y), r3(p.z)];
}

/** Tree items face outward from the trunk; ground items get a stable random turn. */
function yawFor(item: Pick<Item, "id" | "pos" | "surface">) {
  if (item.surface === "tree") return Math.atan2(item.pos[0], item.pos[2]);
  return ((seedOf(item.id) % 360) * Math.PI) / 180;
}

function worldNormal(e: ThreeEvent<PointerEvent | MouseEvent>) {
  if (!e.face) return new THREE.Vector3(0, 1, 0);
  return e.face.normal.clone().transformDirection(e.object.matrixWorld).normalize();
}

// ---------- scenery ----------

/** Low-poly cone with a deterministic wobble so the tree looks hand-made. */
function useJaggedCone(radius: number, height: number, seed: number) {
  return useMemo(() => {
    const g = new THREE.ConeGeometry(radius, height, 11, 3);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (v.y > height / 2 - 0.01) continue; // keep the tip
      const k = Math.sin(v.x * 12.9898 + v.z * 78.233 + v.y * 37.719 + seed) * 43758.5453;
      const n = (k - Math.floor(k) - 0.5) * 0.22;
      const len = Math.hypot(v.x, v.z) || 1;
      v.x += (v.x / len) * n * radius * 0.5;
      v.z += (v.z / len) * n * radius * 0.5;
      v.y += n * 0.15;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, [radius, height, seed]);
}

const TIERS: { r: number; h: number; y: number; c: string }[] = [
  { r: 2.2, h: 2.2, y: 1.75, c: "#1d6337" },
  { r: 1.75, h: 1.9, y: 2.75, c: "#226f40" },
  { r: 1.3, h: 1.6, y: 3.65, c: "#287c48" },
  { r: 0.8, h: 1.3, y: 4.45, c: "#2f8952" },
];

function Tier({ r, h, y, c, i }: { r: number; h: number; y: number; c: string; i: number }) {
  const geo = useJaggedCone(r, h, i * 7.1);
  return (
    <mesh geometry={geo} position={[0, y, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={c} flatShading roughness={0.9} />
    </mesh>
  );
}

function BackgroundTree({ x, z, s }: { x: number; z: number; s: number }) {
  const geo = useJaggedCone(1, 2.2, x * 3 + z);
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh geometry={geo} position={[0, 1.4, 0]} castShadow>
        <meshStandardMaterial color="#174a2c" flatShading roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.25, 0]}>
        <coneGeometry args={[0.38, 0.5, 7]} />
        <meshStandardMaterial color="#f2f7fc" flatShading />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.14, 0.18, 0.4, 6]} />
        <meshStandardMaterial color="#5a3a22" flatShading />
      </mesh>
    </group>
  );
}

const FOREST: { x: number; z: number; s: number }[] = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2 + 0.4;
  const d = 6.6 + ((i * 37) % 10) / 5;
  return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.7 + ((i * 53) % 10) / 20 };
}).filter((t) => t.z < 1.5); // keep the camera's side clear

function useDotTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.5, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);
}

function Snow({ count = 700 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const dot = useDotTexture();
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = Math.random() * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
      speeds[i] = 0.25 + Math.random() * 0.5;
    }
    return { positions, speeds };
  }, [count]);
  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const a = pts.geometry.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) - speeds[i] * dt;
      if (y < 0) y += 10;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.08);
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={dot} color="#ffffff" size={0.09} transparent opacity={0.9} depthWrite={false} alphaTest={0.01} />
    </points>
  );
}

// ---------- items ----------

function ItemNode({
  item,
  lit,
  active,
  canDrag,
  onPress,
}: {
  item: Item;
  lit: boolean;
  active: boolean;
  canDrag: boolean;
  onPress: (e: ThreeEvent<PointerEvent>, item: Item) => void;
}) {
  const Deco = DECORATIONS[item.type];
  const ref = useRef<THREE.Group>(null);
  const seed = seedOf(item.id);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = active ? 1.15 + Math.sin(clock.elapsedTime * 6) * 0.06 : 1;
    ref.current.scale.setScalar(THREE.MathUtils.lerp(ref.current.scale.x, s, 0.2));
  });
  if (!Deco) return null;
  return (
    <group
      ref={ref}
      position={item.pos}
      rotation={[0, yawFor(item), 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onPress(e, item);
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = canDrag ? "grab" : "pointer";
      }}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <Deco lit={lit} seed={seed} axisDist={Math.hypot(item.pos[0], item.pos[2])} />
    </group>
  );
}

function Ghost({ type, pos, surface }: { type: string; pos: Vec3; surface: Surface }) {
  const Deco = DECORATIONS[type];
  if (!Deco) return null;
  return (
    <group position={pos} rotation={[0, yawFor({ id: "ghost", pos, surface }), 0]} raycast={() => null}>
      <Deco lit seed={7} ghost axisDist={Math.hypot(pos[0], pos[2])} />
    </group>
  );
}

/**
 * drei's <Html> mounts its own React root inside the canvas's event-source element.
 * Stop native events at that root container: React (listening on the container) still
 * sees them, but they no longer bubble into R3F and land on the tree behind the card.
 */
function useShieldEvents() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // drei forwards the ref to the div *inside* its root container; listen on the container
    const el = ref.current?.parentElement;
    if (!el) return;
    const stop = (e: Event) => e.stopPropagation();
    const types = ["pointerdown", "pointermove", "pointerup", "click", "wheel", "dblclick"];
    types.forEach((t) => el.addEventListener(t, stop));
    return () => types.forEach((t) => el.removeEventListener(t, stop));
  });
  return ref;
}

// ---------- the world ----------

function World(props: SceneProps) {
  const { items, defs, me, readOnly, selected, lit, activeId, popover } = props;
  const { camera, gl, raycaster } = useThree();
  const treeRef = useRef<THREE.Group>(null);
  const groundRef = useRef<THREE.Mesh>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [ghost, setGhost] = useState<{ pos: Vec3; surface: Surface } | null>(null);

  // latest props for window listeners
  const live = useRef(props);
  live.current = props;

  const drag = useRef<{
    id: string;
    type: string;
    sx: number;
    sy: number;
    moved: boolean;
    canDrag: boolean;
    surfaces: Surface[];
  } | null>(null);

  const allowed = (type: string) => defs.find((d) => d.type === type)?.surfaces ?? [];

  // drag + tap handling lives on window so it keeps working off the item
  useEffect(() => {
    const ndc = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < TAP_SLOP) return;
      d.moved = true;
      if (!d.canDrag) return;
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const targets: THREE.Object3D[] = [];
      if (d.surfaces.includes("tree") && treeRef.current) targets.push(treeRef.current);
      if (d.surfaces.includes("ground") && groundRef.current) targets.push(groundRef.current);
      const hit = raycaster.intersectObjects(targets, true)[0];
      if (!hit || !hit.face) return;
      const surface: Surface = hit.object === groundRef.current ? "ground" : "tree";
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
      live.current.onDragMove(d.id, surfacePos(d.type, surface, hit.point, normal), surface);
    };
    const onUp = () => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      if (controlsRef.current) controlsRef.current.enabled = true;
      document.body.style.cursor = "";
      if (d.moved && d.canDrag) live.current.onDragEnd(d.id);
      else if (!d.moved) live.current.onTapItem(d.id);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [camera, gl, raycaster]);

  const onPress = (e: ThreeEvent<PointerEvent>, item: Item) => {
    const canDrag = !readOnly && item.by === me && !item.id.startsWith("tmp-");
    drag.current = {
      id: item.id,
      type: item.type,
      sx: e.nativeEvent.clientX,
      sy: e.nativeEvent.clientY,
      moved: false,
      canDrag,
      surfaces: allowed(item.type),
    };
    if (canDrag && controlsRef.current) {
      controlsRef.current.enabled = false;
      document.body.style.cursor = "grabbing";
    }
    setGhost(null);
  };

  const surfaceHandlers = (surface: Surface) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > TAP_SLOP) return; // that was an orbit, not a tap
      if (readOnly || !selected) return props.onSurfaceTap();
      if (!allowed(selected).includes(surface)) {
        const label = defs.find((d) => d.type === selected)?.label.toLowerCase() ?? "that";
        return props.onBadSpot(surface === "tree" ? `Put the ${label} on the snow.` : `Put the ${label} on the tree.`);
      }
      props.onPlace(selected, surfacePos(selected, surface, e.point, worldNormal(e)), surface);
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (readOnly || !selected || drag.current || e.pointerType === "touch") return;
      e.stopPropagation();
      if (!allowed(selected).includes(surface)) {
        document.body.style.cursor = "not-allowed";
        return setGhost(null);
      }
      document.body.style.cursor = "copy";
      setGhost({ pos: surfacePos(selected, surface, e.point, worldNormal(e)), surface });
    },
    onPointerOut: () => {
      setGhost(null);
      document.body.style.cursor = "";
    },
  });

  useEffect(() => {
    if (!selected) setGhost(null);
  }, [selected]);

  const active = items.find((i) => i.id === activeId);
  const shieldRef = useShieldEvents();

  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 13, 30]} />
      <Stars radius={60} depth={25} count={1800} factor={3} saturation={0} fade speed={0.6} />

      <hemisphereLight args={["#b7c9ff", "#ffffff", 0.45]} />
      <ambientLight intensity={0.15} color="#9fb8ff" />
      <directionalLight
        position={[4, 9, 6]}
        intensity={1.4}
        color="#dfe8ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0005}
      />
      <pointLight position={[0, 2.6, 2]} intensity={lit ? 9 : 0} distance={9} color="#ffc36b" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} color="#ffe3b0" position={[3, 4, 4]} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#9fc4ff" position={[-4, 3, -2]} scale={[5, 3, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#ffffff" position={[0, 8, 0]} scale={3} />
      </Environment>

      {/* moon */}
      <mesh position={[-11, 11, -20]}>
        <sphereGeometry args={[1.3, 32, 24]} />
        <meshStandardMaterial color="#fff4c2" emissive="#fff4c2" emissiveIntensity={1.6} toneMapped={false} fog={false} />
      </mesh>

      {/* ground */}
      <mesh
        ref={groundRef}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        {...surfaceHandlers("ground")}
      >
        <circleGeometry args={[9, 64]} />
        <meshStandardMaterial color="#e9f1f9" roughness={0.95} />
      </mesh>

      {/* the tree */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.36, 0.9, 8]} />
        <meshStandardMaterial color="#6b4226" flatShading roughness={1} />
      </mesh>
      <group ref={treeRef} {...surfaceHandlers("tree")}>
        {TIERS.map((t, i) => (
          <Tier key={i} {...t} i={i} />
        ))}
      </group>

      {FOREST.map((f, i) => (
        <BackgroundTree key={i} {...f} />
      ))}

      <Snow />

      {items.map((item) => (
        <ItemNode
          key={item.id}
          item={item}
          lit={lit}
          active={item.id === activeId}
          canDrag={!readOnly && item.by === me}
          onPress={onPress}
        />
      ))}

      {ghost && selected && <Ghost type={selected} {...ghost} />}

      {active && popover && (
        <Html ref={shieldRef} position={active.pos} zIndexRange={[100, 0]} style={{ pointerEvents: "auto" }}>
          <div className="popover-anchor">{popover}</div>
        </Html>
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[0, 2.4, 0]}
        enablePan={false}
        enableDamping
        minDistance={4}
        maxDistance={13}
        minPolarAngle={0.35}
        maxPolarAngle={1.48}
        rotateSpeed={0.7}
      />

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={1.1} radius={0.7} />
        <Vignette offset={0.3} darkness={0.55} />
      </EffectComposer>
    </>
  );
}

export default function Scene(props: SceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [0, 3.4, 9.2], fov: 45, near: 0.1, far: 120 }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      onPointerMissed={() => props.onEmptyTap()}
    >
      <World {...props} />
    </Canvas>
  );
}
