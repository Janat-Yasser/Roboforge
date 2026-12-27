// Copyright (c) 2026 Janat Yasser. All rights reserved.
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Grid, Html, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { CatmullRomCurve3, Vector3, type Group, type Mesh, type MeshBasicMaterial } from "three";
import type { Catalog, RobotSpec } from "@roboforge/spec";
import { signalClass, type SignalClass } from "@/features/parts/pin-style";
import { layoutRobot, type PlacedPart, type PlacedWheel } from "./layout";

export interface RobotViewerProps {
  spec: RobotSpec;
  catalog: Catalog;
  dark?: boolean;
  autoRotate?: boolean;
  spinWheels?: boolean;
  showSensors?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Error/warning severity per component id — tints parts with problems. */
  severity?: Record<string, "error" | "warning" | "info" | undefined>;
  interactive?: boolean;
  cameraDistance?: number;
  /** Turntable mode: no grid or orbiting; the page turns the robot through `yaw` and `pitch` (radians). */
  turntable?: { yaw: number; pitch: number };
  /** Parts to pick out, e.g. everything in one subsystem. */
  highlightIds?: ReadonlySet<string>;
}

const ACCENT = "#ff7d47";
const HOVER = "#ffb08c";

function Part({ p, selected, hovered, sev, onHover, onSelect }: { p: PlacedPart; selected: boolean; hovered: boolean; sev?: string; onHover: (id: string | null) => void; onSelect?: (id: string) => void }) {
  const [x, y, z] = p.position;
  const [sx, sy, sz] = p.size;
  const ring = selected ? ACCENT : hovered ? HOVER : sev === "error" ? "#f43f5e" : sev === "warning" ? "#f59e0b" : null;
  const handlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHover(p.id);
    },
    onPointerOut: () => onHover(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelect?.(p.id);
    },
  };
  const body = (color: string, rough = 0.6, metal = 0.1) => <meshStandardMaterial color={ring ?? color} roughness={rough} metalness={metal} emissive={ring ?? "#000"} emissiveIntensity={ring ? 0.25 : 0} />;

  let model: React.ReactNode;
  switch (p.shape) {
    case "controller":
      model = (
        <group>
          <RoundedBox args={[sx, 0.003, sz]} radius={0.001} castShadow>{body("#1f2937", 0.5)}</RoundedBox>
          <mesh position={[sx * 0.18, 0.004, 0]} castShadow><boxGeometry args={[sx * 0.32, 0.004, sz * 0.62]} />{body("#cbd5e1", 0.25, 0.8)}</mesh>
          <mesh position={[-sx * 0.2, 0.003, 0]}><boxGeometry args={[0.009, 0.004, 0.007]} />{body("#9ca3af", 0.3, 0.7)}</mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, 0.0035, (s * sz) / 2.3]}><boxGeometry args={[sx * 0.9, 0.004, 0.0025]} />{body("#111827")}</mesh>
          ))}
          <mesh position={[-sx * 0.38, 0.004, sz * 0.25]}><sphereGeometry args={[0.0018, 12, 12]} /><meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2} /></mesh>
        </group>
      );
      break;
    case "driver":
    case "board":
    case "transceiver":
    case "imu":
      model = (
        <group>
          <RoundedBox args={[sx, 0.0025, sz]} radius={0.001} castShadow>{body(p.shape === "driver" ? "#b91c1c" : p.shape === "imu" ? "#1d4ed8" : p.shape === "transceiver" ? "#0f766e" : "#15803d")}</RoundedBox>
          <mesh position={[0, 0.003, 0]} castShadow><boxGeometry args={[sx * 0.35, 0.002, sz * 0.35]} />{body("#111827", 0.4)}</mesh>
        </group>
      );
      break;
    case "regulator":
      model = (
        <group>
          <RoundedBox args={[sx, 0.002, sz]} radius={0.001} castShadow>{body("#1e40af")}</RoundedBox>
          <mesh position={[-sx * 0.15, 0.006, 0]} castShadow><cylinderGeometry args={[0.006, 0.006, 0.01, 20]} />{body("#0f172a", 0.3, 0.5)}</mesh>
          <mesh position={[sx * 0.22, 0.004, 0]} castShadow><boxGeometry args={[0.009, 0.007, 0.009]} />{body("#3b82f6", 0.4)}</mesh>
        </group>
      );
      break;
    case "battery":
      model = (
        <group>
          <RoundedBox args={[sx, sy, sz]} radius={0.004} smoothness={3} castShadow>{body("#334155", 0.35, 0.2)}</RoundedBox>
          <mesh position={[0, 0, sz / 2 + 0.0002]}><planeGeometry args={[sx * 0.7, sy * 0.55]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0, -sz / 2 - 0.0002]} rotation={[0, Math.PI, 0]}><planeGeometry args={[sx * 0.7, sy * 0.55]} /><meshStandardMaterial color="#facc15" /></mesh>
        </group>
      );
      break;
    case "tof":
    case "ir":
      model = (
        <group>
          <RoundedBox args={[0.003, sy, sz]} radius={0.001} castShadow>{body(p.shape === "ir" ? "#0f172a" : "#6d28d9")}</RoundedBox>
          <mesh position={[0.003, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0025, 0.0025, 0.003, 16]} />{body("#0b1020", 0.1, 0.4)}</mesh>
        </group>
      );
      break;
    case "sonar":
      model = (
        <group>
          <RoundedBox args={[0.003, sy, sz]} radius={0.001} castShadow>{body("#1d4ed8")}</RoundedBox>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0.007, 0, (s * sz) / 4]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.008, 0.008, 0.012, 24]} />{body("#d1d5db", 0.25, 0.8)}</mesh>
          ))}
        </group>
      );
      break;
    case "lidar":
      model = <LidarModel sx={sx} sy={sy} body={body} />;
      break;
    case "estop":
      model = (
        <group>
          <mesh castShadow position={[0, -sy / 4, 0]}><cylinderGeometry args={[sx / 2, sx / 2, sy / 2, 28]} />{body("#facc15", 0.5)}</mesh>
          <mesh castShadow position={[0, sy / 5, 0]}><cylinderGeometry args={[sx / 2.6, sx / 2.3, sy / 3, 28]} />{body("#dc2626", 0.35)}</mesh>
        </group>
      );
      break;
    case "servo":
      model = <RoundedBox args={[sx, sy, sz]} radius={0.002} castShadow>{body("#2563eb", 0.4)}</RoundedBox>;
      break;
    default:
      model = <RoundedBox args={[sx, sy, sz]} radius={0.002} castShadow>{body("#64748b")}</RoundedBox>;
  }
  return (
    <group position={[x, y, z]} rotation={[0, p.yaw, 0]} {...handlers}>
      {model}
      {hovered && (
        <Html center position={[0, sy + 0.02, 0]} distanceFactor={0.6} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-lg border border-border bg-panel px-2 py-1 text-[11px] shadow-lg">
            <div className="font-mono font-semibold text-fg">{p.name}</div>
            <div className="text-muted">{p.title}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

function LidarModel({ sx, sy, body }: { sx: number; sy: number; body: (c: string, r?: number, m?: number) => React.ReactNode }) {
  const head = useRef<Group>(null);
  useFrame((_, dt) => {
    if (head.current) head.current.rotation.y += dt * 3;
  });
  return (
    <group>
      <mesh castShadow position={[0, -sy / 4, 0]}><cylinderGeometry args={[sx / 2, sx / 2, sy / 2, 32]} />{body("#111827", 0.4)}</mesh>
      <group ref={head} position={[0, sy / 5, 0]}>
        <mesh castShadow><cylinderGeometry args={[sx / 2.6, sx / 2.6, sy / 2.4, 32]} />{body("#1f2937", 0.3, 0.4)}</mesh>
        <mesh position={[sx / 2.6, 0, 0]}><boxGeometry args={[0.004, sy / 5, 0.014]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} /></mesh>
      </group>
    </group>
  );
}

function Wheel({ w, spin, selected, hovered, onHover, onSelect }: { w: PlacedWheel; spin: boolean; selected: boolean; hovered: boolean; onHover: (id: string | null) => void; onSelect?: (id: string) => void }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin && ref.current) ref.current.rotation.z -= dt * 4;
  });
  const hub = selected ? ACCENT : hovered ? HOVER : "#e5e7eb";
  const outward = w.side === "left" ? -1 : 1;
  return (
    <group
      position={w.position}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(w.id);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(w.id);
      }}
    >
      <group ref={ref}>
        <mesh castShadow>
          <torusGeometry args={[w.radius - 0.0075, 0.0095, 18, 56]} />
          <meshStandardMaterial color="#15181b" roughness={0.85} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[w.radius * 0.74, w.radius * 0.74, 0.012, 48, 1, true]} />
          <meshStandardMaterial color="#8b949b" roughness={0.25} metalness={0.9} side={2} />
        </mesh>
        {Array.from({ length: 5 }, (_, i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 5]}>
            <mesh position={[0, w.radius * 0.4, outward * 0.004]} castShadow>
              <boxGeometry args={[0.0045, w.radius * 0.72, 0.004]} />
              <meshStandardMaterial color={hub} roughness={0.28} metalness={0.75} emissive={selected || hovered ? hub : "#000"} emissiveIntensity={0.35} />
            </mesh>
          </group>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, outward * 0.005]}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.008, 24]} />
          <meshStandardMaterial color="#2a3036" roughness={0.3} metalness={0.7} />
        </mesh>
      </group>
      {/* gear motor body behind the wheel */}
      <mesh position={[0, 0, -outward * 0.03]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.035, 20]} />
        <meshStandardMaterial color="#d4a017" roughness={0.3} metalness={0.7} />
      </mesh>
      {hovered && (
        <Html center position={[0, w.radius + 0.02, 0]} distanceFactor={0.6} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-lg border border-border bg-panel px-2 py-1 text-[11px] font-mono font-semibold text-fg shadow-lg">{w.name}</div>
        </Html>
      )}
    </group>
  );
}

function SenseCone({ position, yaw, range }: { position: [number, number, number]; yaw: number; range: number }) {
  const mat = useRef<MeshBasicMaterial>(null);
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.8) % 1;
    if (mat.current) mat.current.opacity = 0.22 * (1 - t);
    if (mesh.current) mesh.current.scale.setScalar(0.3 + t * 0.7);
  });
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh ref={mesh} position={[range / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[range * 0.28, range, 32, 1, true]} />
        <meshBasicMaterial ref={mat} color={ACCENT} transparent opacity={0.2} depthWrite={false} side={2} />
      </mesh>
    </group>
  );
}

const WIRE: Record<SignalClass, string> = {
  power: "#e2412f", ground: "#22272b", i2c: "#8f7cf0", uart: "#2fb5ae", can: "#e39a2d", motor: "#d3589f", pwm: "#3fae7c", spi: "#6f8fd0", logic: "#4a97dd", other: "#8b949b",
};

/** The design's real connections, drawn as jumper wires between the parts on the deck. */
function Wires({ spec, catalog, layout }: { spec: RobotSpec; catalog: Catalog; layout: ReturnType<typeof layoutRobot> }) {
  const wires = useMemo(() => {
    const at = new Map<string, [number, number, number]>([
      ...layout.parts.map((p) => [p.id, [p.position[0], layout.deckY + 0.004, p.position[2]]] as [string, [number, number, number]]),
      ...layout.wheels.map((w) => [w.id, [w.position[0], layout.deckY - 0.006, w.position[2] * 0.72]] as [string, [number, number, number]]),
    ]);
    const perPair = new Map<string, number>();
    return spec.connections.flatMap((w) => {
      const a = at.get(w.from.componentId);
      const b = at.get(w.to.componentId);
      if (!a || !b) return [];
      const pair = [w.from.componentId, w.to.componentId].sort().join();
      const n = perPair.get(pair) ?? 0;
      perPair.set(pair, n + 1);
      const pin = (r: typeof w.from) => {
        const c = spec.components.find((x) => x.id === r.componentId);
        return c && catalog.get(c.ref.catalogId, c.ref.version)?.pins.find((p) => p.name === r.pin);
      };
      const type = pin(w.from)?.type === "gpio" ? pin(w.to)?.type : pin(w.from)?.type;
      const off = (n - 2) * 0.0026;
      const lift = 0.016 + (n % 4) * 0.0025;
      const curve = new CatmullRomCurve3([
        new Vector3(a[0] + off, a[1], a[2] + off),
        new Vector3(a[0] * 0.75 + b[0] * 0.25 + off, Math.max(a[1], b[1]) + lift, a[2] * 0.75 + b[2] * 0.25 + off),
        new Vector3(a[0] * 0.25 + b[0] * 0.75 + off, Math.max(a[1], b[1]) + lift, a[2] * 0.25 + b[2] * 0.75 + off),
        new Vector3(b[0] + off, b[1], b[2] + off),
      ]);
      return [{ id: w.id, curve, color: WIRE[signalClass(type)] }];
    });
  }, [spec, catalog, layout]);
  return (
    <>
      {wires.map((w) => (
        <mesh key={w.id} castShadow>
          <tubeGeometry args={[w.curve, 20, 0.0009, 6]} />
          <meshStandardMaterial color={w.color} roughness={0.5} />
        </mesh>
      ))}
    </>
  );
}

/** Eases the robot and camera towards the requested turntable angles. */
function Turntable({ yaw, pitch, distance, children }: { yaw: number; pitch: number; distance: number; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const now = useRef({ yaw, pitch });
  useFrame(({ camera, size }, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    now.current.yaw += (yaw - now.current.yaw) * k;
    now.current.pitch += (pitch - now.current.pitch) * k;
    if (group.current) group.current.rotation.y = now.current.yaw;
    // Tall, narrow screens need to stand further back to keep the wheels in frame.
    const d = distance * Math.max(1, 1.2 / Math.max(0.3, size.width / Math.max(1, size.height)));
    camera.position.set(0, 0.03 + Math.sin(now.current.pitch) * d, Math.cos(now.current.pitch) * d);
    camera.lookAt(0, 0.045, 0);
  });
  return <group ref={group}>{children}</group>;
}

function RobotScene(props: RobotViewerProps) {
  const layout = useMemo(() => layoutRobot(props.spec, props.catalog), [props.spec, props.catalog]);
  const [hover, setHover] = useState<string | null>(null);
  const [cl, ch, cw] = layout.chassis.size;
  return (
    <group onPointerMissed={() => props.onSelect?.(null)}>
      <RoundedBox args={[cl, ch, cw]} radius={0.012} smoothness={4} position={layout.chassis.center} castShadow receiveShadow>
        <meshStandardMaterial color="#dfe4e7" roughness={0.3} metalness={0.35} />
      </RoundedBox>
      {/* deck plate */}
      <mesh position={[0, layout.deckY + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cl * 0.92, cw * 0.86]} />
        <meshStandardMaterial color="#2b343b" roughness={0.75} />
      </mesh>
      <mesh position={[cl / 2 - 0.0005, layout.chassis.center[1], 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[cw * 0.9, ch * 0.4]} />
        <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.4} />
      </mesh>
      {layout.casters.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <sphereGeometry args={[0.012, 20, 20]} />
          <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.2} />
        </mesh>
      ))}
      {layout.wheels.map((w) => (
        <Wheel key={w.id} w={w} spin={!!props.spinWheels} selected={props.selectedId === w.id || !!props.highlightIds?.has(w.id)} hovered={hover === w.id} onHover={setHover} onSelect={props.onSelect ?? undefined} />
      ))}
      {layout.parts.map((p) => (
        <Part key={p.id} p={p} selected={props.selectedId === p.id || !!props.highlightIds?.has(p.id)} hovered={hover === p.id} sev={props.severity?.[p.id]} onHover={setHover} onSelect={props.onSelect ?? undefined} />
      ))}
      <Wires spec={props.spec} catalog={props.catalog} layout={layout} />
      {props.showSensors !== false && layout.senseCones.map((c) => <SenseCone key={c.id} {...c} />)}
    </group>
  );
}

/**
 * Keeps the whole robot in view: picks a camera distance from the robot's size and the viewport's
 * aspect ratio (narrow panels need to back off), preserving the current viewing direction.
 */
function AutoFrame({ radius, base }: { radius: number; base?: number }) {
  const { camera, size, controls } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const bucket = Math.round(aspect * 10);
  useEffect(() => {
    const fov = (38 * Math.PI) / 180;
    const fit = radius / Math.sin(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect)) / 2);
    const dist = Math.max(base ?? 0, fit * 1.05);
    const target = (controls as unknown as { target?: { x: number; y: number; z: number } } | null)?.target ?? { x: 0, y: 0.04, z: 0 };
    const dir = camera.position.clone().sub(target as never);
    if (dir.lengthSq() < 1e-6) dir.set(0.8, 0.55, 0.8);
    dir.normalize().multiplyScalar(dist);
    camera.position.set(target.x + dir.x, target.y + dir.y, target.z + dir.z);
    camera.updateProjectionMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucket, radius, base, controls]);
  return null;
}

/** Interactive 3D preview of the robot described by the spec. */
export default function RobotViewer(props: RobotViewerProps) {
  const d = props.cameraDistance ?? 0.55;
  const radius = useMemo(() => {
    const l = layoutRobot(props.spec, props.catalog);
    const [x, y, z] = l.chassis.size;
    return Math.max(0.12, Math.hypot(x, y + 0.08, z) / 2 + 0.03);
  }, [props.spec, props.catalog]);
  const studio = props.turntable;
  return (
    <Canvas shadows dpr={[1, 2]} gl={{ alpha: true }} camera={{ position: studio ? [0, 0.12, radius * 3.4] : [d * 0.8, d * 0.55, d * 0.8], fov: studio ? 30 : 38, near: 0.01, far: 20 }} style={{ touchAction: studio ? "pan-y" : "none" }}>
      <hemisphereLight args={["#dfeaf1", props.dark ? "#1a2a35" : "#93a3ac", 0.7]} />
      <directionalLight position={[0.6, 1.2, 0.5]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-near={0.1} shadow-camera-far={4} shadow-camera-left={-0.5} shadow-camera-right={0.5} shadow-camera-top={0.5} shadow-camera-bottom={-0.5} />
      <directionalLight position={[-0.8, 0.4, -0.6]} intensity={0.6} color="#a9c4d4" />
      {/* Softboxes for the reflections; built here, so nothing is downloaded. */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[4, 1.4, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[3, 1, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[2, 1, 1]} color="#dbe8ef" />
        <Lightformer form="rect" intensity={0.8} position={[-3, 1, 0]} rotation={[0, Math.PI / 2, 0]} scale={[3, 1, 1]} color="#8fb0c4" />
      </Environment>
      <ContactShadows position={[0, 0.0005, 0]} opacity={props.dark ? 0.75 : 0.5} scale={1.2} blur={2.2} far={0.3} />
      {studio ? (
        <Turntable {...studio} distance={radius * 3.1}>
          <RobotScene {...props} />
        </Turntable>
      ) : (
        <>
          <AutoFrame radius={radius} base={props.cameraDistance} />
          <RobotScene {...props} />
          <Grid
            position={[0, 0, 0]}
            args={[4, 4]}
            cellSize={0.02}
            cellThickness={0.6}
            sectionSize={0.1}
            sectionThickness={1}
            cellColor={props.dark ? "#223543" : "#b9c7d0"}
            sectionColor={props.dark ? "#35505f" : "#93a3ac"}
            fadeDistance={1.6}
            fadeStrength={1.5}
            infiniteGrid
          />
          <OrbitControls
            makeDefault
            enablePan={props.interactive !== false}
            enableZoom={props.interactive !== false}
            autoRotate={!!props.autoRotate}
            autoRotateSpeed={1.2}
            minDistance={0.2}
            maxDistance={2}
            maxPolarAngle={Math.PI / 2.05}
            target={[0, 0.04, 0]}
          />
        </>
      )}
    </Canvas>
  );
}
