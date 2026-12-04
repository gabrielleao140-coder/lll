import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useUI } from "../store";
import { guideDestination } from "../sim/warehouse";
import {
  AGV_CONTROL,
  AGV_ROUTES,
  AISLE_AGV_ROUTES,
  DELIVERY_COLORS,
  DISPATCH,
  HALL_GATE,
  HALL_WALL,
  HOUSES,
  SUPPLIER_DOCK,
  TRUCK_LANE,
  TRUCK_SPAWN,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  YARD,
} from "../sim/warehouseWorld";
import { concreteTexture, signTexture } from "./textures";
import { runtime } from "./runtime";

export type Part = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
};

export function Instances({ parts }: { parts: Part[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    const color = new THREE.Color();
    parts.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.scale.set(p.w, p.h, p.d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, color.set(p.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, parts.length]} castShadow receiveShadow>
      <boxGeometry />
      <meshStandardMaterial roughness={0.85} />
    </instancedMesh>
  );
}
function WorldSign({
  text,
  color,
  x,
  y = 2.2,
  z,
  width = 3,
}: {
  text: string;
  color: string;
  x: number;
  y?: number;
  z: number;
  width?: number;
}) {
  const texture = useMemo(() => signTexture(text, "#263035", color), [text, color]);
  return (
    <sprite position={[x, y, z]} scale={[width, width / 4, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}
export function WarehouseWorld({ splitActive = false }: { splitActive?: boolean }) {
  const texture = useMemo(() => concreteTexture(), []);
  const parts = useMemo(() => {
    const p: Part[] = [];
    const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) =>
      p.push({ x, y, z, w, h, d, color });
    // Pátio externo, ruas, calçadas e área de carga inteiramente a leste do HALL.
    const streetX = (TRUCK_LANE.minX + TRUCK_LANE.maxX) / 2;
    const streetW = TRUCK_LANE.maxX - TRUCK_LANE.minX + 1;
    const streetStartZ = YARD.z0 + 1;
    const crossZ = HOUSES[1].doorZ - 3;
    const streetEndZ = crossZ + 2.8;
    const streetLen = streetEndZ - streetStartZ;
    const crossStartX = YARD.x0 + 1;
    const crossEndX = WORLD_WIDTH - 2;
    const crossW = crossEndX - crossStartX;
    // Pátio pavimentado do portão até a rua
    add(
      (HALL_WALL.east + TRUCK_LANE.minX) / 2,
      0,
      HALL_GATE.zCenter,
      TRUCK_LANE.minX - HALL_WALL.east + 1,
      0.03,
      9,
      "#556167",
    );
    // Pista norte-sul e rua leste-oeste
    add(streetX, 0, (streetStartZ + streetEndZ) / 2, streetW, 0.03, streetLen, "#424c52");
    add((crossStartX + crossEndX) / 2, 0, crossZ, crossW, 0.03, 5.6, "#424c52");
    // Calçadas das casas no pátio leste/sudeste
    const eastHouse = HOUSES[0];
    add(
      eastHouse.doorX + 1.1,
      0.06,
      (streetStartZ + crossZ) / 2,
      0.7,
      0.12,
      crossZ - streetStartZ,
      "#bac6c4",
    );
    add((crossStartX + crossEndX) / 2, 0.06, crossZ + 3.2, crossW, 0.12, 0.7, "#bac6c4");
    // Faixas centrais amarelas
    for (let z = streetStartZ + 1; z < streetEndZ - 2; z += 1.8)
      add(streetX, 0.035, z, 0.1, 0.02, 0.85, "#f1dc85");
    for (let x = crossStartX + 1; x < crossEndX - 1; x += 1.8)
      add(x, 0.035, crossZ, 0.85, 0.02, 0.1, "#f1dc85");
    for (const h of HOUSES) {
      const c = DELIVERY_COLORS[h.color];
      add(h.x, 1.2, h.z, h.w, 2.4, h.d, c);
      add(h.x, 2.55, h.z, h.w + 0.4, 0.35, h.d + 0.4, "#e1e7e1");
      add(h.x, 0.25, h.z, h.w + 0.15, 0.5, h.d + 0.15, "#9ca9aa");
      for (const offset of [-1.4, 1.4]) {
        add(h.x + offset, 1.5, h.z - h.d / 2 - 0.025, 0.85, 0.85, 0.04, "#bfe5ec");
        add(h.x + offset, 1.5, h.z - h.d / 2 - 0.06, 0.05, 0.9, 0.04, "#e1e7e1");
      }
      add(h.doorX, 0.02, h.doorZ, 2.1, 0.04, 1.9, c);
    }
    for (const [x, z] of [
      [TRUCK_LANE.maxX + 1.5, YARD.z0 + 4],
      [TRUCK_LANE.maxX + 1.5, HALL_GATE.z0 - 2],
      [TRUCK_LANE.maxX + 1.5, HALL_GATE.z1 + 4],
      [YARD.x0 + 2, crossZ + 3.2],
      [WORLD_WIDTH - 4, crossZ + 3.2],
    ]) {
      if (x === undefined || z === undefined) continue;
      add(x, 1.55, z, 0.08, 3.1, 0.08, "#34434a");
      add(x, 3.08, z, 0.8, 0.12, 0.2, "#e8d3a0");
    }
    // Cercas externas alinhadas com a grade de colisão (WORLD_WIDTH × WORLD_HEIGHT).
    add((WORLD_WIDTH - 1) / 2, 0.4, WORLD_HEIGHT - 1, WORLD_WIDTH, 0.8, 0.18, "#637f70");
    add(WORLD_WIDTH - 1, 0.4, (WORLD_HEIGHT - 1) / 2, 0.18, 0.8, WORLD_HEIGHT, "#637f70");
    const westOutLen = WORLD_HEIGHT - 1 - HALL_WALL.south;
    add(0, 0.4, HALL_WALL.south + westOutLen / 2, 0.18, 0.8, westOutLen, "#637f70");
    const northOutLen = WORLD_WIDTH - 1 - HALL_WALL.east;
    add(HALL_WALL.east + northOutLen / 2, 0.4, 0, northOutLen, 0.8, 0.18, "#637f70");
    add(DISPATCH.x, 0.35, DISPATCH.z, 0.8, 0.7, 3.3, "#829ca3");
    // Os circuitos magnéticos são desenhados a partir de AGV_ROUTES.
    for (const route of AGV_ROUTES)
      for (let i = 0; i < route.length; i++) {
        const a = route[i];
        const b = route[(i + 1) % route.length];
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
        for (let j = 0; j <= steps; j++)
          add(a.x + (dx * j) / steps, 0.025, a.z + (dz * j) / steps, 0.15, 0.025, 0.15, "#62cfa6");
      }
    // Circuitos dos AGVs de corredor (tráfego interno)
    for (const route of AISLE_AGV_ROUTES)
      for (let i = 0; i < route.length; i++) {
        const a = route[i];
        const b = route[(i + 1) % route.length];
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.7));
        for (let j = 0; j <= steps; j++)
          add(a.x + (dx * j) / steps, 0.022, a.z + (dz * j) / steps, 0.16, 0.018, 0.16, "#f59e0b");
      }
    // Doca de fornecedor na parede oeste do Recebimento
    add(HALL_WALL.west + 0.05, 0.04, SUPPLIER_DOCK.z, 0.55, 0.06, 6.2, "#f59e0b");
    add(HALL_WALL.west, 2.35, SUPPLIER_DOCK.z, 0.38, 0.45, 6.4, "#f59e0b");
    return p;
  }, []);
  return (
    <group>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[(WORLD_WIDTH - 1) / 2, -0.045, (WORLD_HEIGHT - 1) / 2]}
        receiveShadow
      >
        <planeGeometry args={[WORLD_WIDTH, WORLD_HEIGHT]} />
        <meshStandardMaterial color="#748b7a" map={texture} roughness={1} />
      </mesh>
      <Instances parts={parts} />
      {HOUSES.map((h) => (
        <group key={`${h.x},${h.z}`}>
          <WorldSign
            text={`CASA ${h.color === "azul" ? "AZUL" : "LARANJA"}`}
            color={DELIVERY_COLORS[h.color]}
            x={h.doorX}
            z={h.doorZ}
          />
        </group>
      ))}
      <WorldSign
        text="PÁTIO · ENTREGAS"
        color="#f1dc85"
        x={TRUCK_SPAWN.x}
        z={DISPATCH.z}
        y={3}
        width={3.8}
      />
      <AgvControl splitActive={splitActive} />
      {[0, 1].map((i) => (
        <AgvView key={i} index={i} />
      ))}
      {[0, 1, 2].map((i) => (
        <AisleAgvView key={`aisle-${i}`} index={i} />
      ))}
      <SupplierTruckView />
      {Array.from({ length: 18 }, (_, i) => (
        <OrderView key={i} index={i} />
      ))}
      <GuideArrow />
    </group>
  );
}
function OrderView({ index }: { index: number }) {
  const ref = useRef<THREE.Group>(null);
  const labels = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    const g = runtime.game;
    const o = g?.logistics.delivery.orders[index];
    const root = ref.current;
    if (!g || !o || !root) return;
    root.visible = o.status !== "empty";
    root.position.set(o.x, o.y, o.z);
    if (o.status === "truck") root.rotation.y = g.logistics.truck.heading;
    else if (o.owner >= 0) {
      const p = g.players[o.owner];
      if (p) root.rotation.y = Math.atan2(p.facing.x, p.facing.z);
    }
    for (const label of labels.current)
      if (label) {
        label.color.set(DELIVERY_COLORS[o.color]);
        label.emissive.set(DELIVERY_COLORS[o.color]);
      }
  });
  return (
    <group ref={ref} visible={false}>
      <mesh castShadow>
        <boxGeometry args={[0.5, 0.45, 0.48]} />
        <meshStandardMaterial color="#cba06a" roughness={0.9} />
      </mesh>
      {[0.247, -0.247].map((z, i) => (
        <mesh key={z} position={[0, 0, z]}>
          <boxGeometry args={[0.42, 0.33, 0.025]} />
          <meshStandardMaterial
            ref={(m) => {
              labels.current[i] = m;
            }}
            color="#3B82F6"
            emissive="#3B82F6"
            emissiveIntensity={0.15}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.231, 0]}>
        <boxGeometry args={[0.1, 0.018, 0.49]} />
        <meshStandardMaterial color="#efe4ba" />
      </mesh>
    </group>
  );
}
function AgvView({ index }: { index: number }) {
  const ref = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const g = runtime.game;
    const d = g?.logistics.delivery;
    const a = d?.agvs[index];
    const o = ref.current;
    if (!g || !d || !a || !o) return;
    o.visible = d.agvLevel >= (index === 0 ? 1 : 3);
    o.position.set(a.x, 0, a.z);
    o.rotation.y = a.heading;
    if (beacon.current) beacon.current.emissiveIntensity = Math.sin(g.time * 7) > 0 ? 1.5 : 0.15;
  });
  return (
    <group ref={ref} visible={false}>
      <mesh castShadow position={[0, 0.22, 0]}>
        <boxGeometry args={[0.8, 0.38, 1.1]} />
        <meshStandardMaterial color="#e5ebe4" roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[0.76, 0.08, 0.96]} />
        <meshStandardMaterial color="#34434a" />
      </mesh>
      <mesh position={[0, 0.35, 0.56]}>
        <boxGeometry args={[0.6, 0.1, 0.02]} />
        <meshStandardMaterial color="#62cfa6" emissive="#62cfa6" emissiveIntensity={0.7} />
      </mesh>
      {[-0.42, 0.42].flatMap((x) =>
        [-0.3, 0.3].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 0.13, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.12, 0.12, 0.08, 10]} />
            <meshStandardMaterial color="#263035" />
          </mesh>
        )),
      )}
      <mesh position={[0.3, 0.52, -0.4]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial ref={beacon} color="#f1dc85" emissive="#f1dc85" />
      </mesh>
    </group>
  );
}
function AisleAgvView({ index }: { index: number }) {
  const ref = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const g = runtime.game;
    const a = g?.logistics.delivery.aisleAgvs[index];
    const o = ref.current;
    if (!g || !a || !o) return;
    o.visible = a.active;
    if (!a.active) return;
    o.position.set(a.x, 0, a.z);
    o.rotation.y = a.heading;
    if (beacon.current) {
      beacon.current.emissiveIntensity = g.extra.reduced
        ? 0.9
        : Math.sin(g.time * 8 + index) > 0
          ? 1.6
          : 0.2;
    }
  });
  return (
    <group ref={ref} visible={false}>
      <mesh castShadow position={[0, 0.22, 0]}>
        <boxGeometry args={[0.78, 0.36, 1.05]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.72, 0.08, 0.92]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <mesh position={[0, 0.28, 0.54]}>
        <boxGeometry args={[0.64, 0.12, 0.03]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.85} />
      </mesh>
      {[-0.4, 0.4].flatMap((x) =>
        [-0.28, 0.28].map((z) => (
          <mesh key={`${x},${z}`} position={[x, 0.12, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 10]} />
            <meshStandardMaterial color="#171b1d" />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.52, -0.3]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial ref={beacon} color="#fbbf24" emissive="#f59e0b" />
      </mesh>
    </group>
  );
}

function SupplierTruckView() {
  const ref = useRef<THREE.Group>(null);
  const sprite = useRef<THREE.Sprite>(null);
  const lastSig = useRef("");
  const badge = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, ctx, texture };
  }, []);
  useEffect(() => () => badge.texture.dispose(), [badge]);

  useFrame((_, delta) => {
    const g = runtime.game;
    const st = g?.logistics.delivery.supplierTruck;
    const root = ref.current;
    if (!g || !st || !root) return;
    const targetX = st.active ? SUPPLIER_DOCK.dockX : SUPPLIER_DOCK.dockX - 7;
    root.position.x += (targetX - root.position.x) * (1 - Math.exp(-5 * Math.min(delta, 0.05)));
    root.visible = root.position.x > SUPPLIER_DOCK.dockX - 6.6;

    const sig = st.active
      ? `on:${st.unloaded}/${st.totalPallets}:${Math.ceil(st.timeLeft)}`
      : `off:${Math.ceil(st.nextArriveIn)}`;
    if (lastSig.current !== sig && badge.ctx) {
      lastSig.current = sig;
      const { ctx, canvas, texture } = badge;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = st.active ? "rgba(24, 18, 10, 0.92)" : "rgba(18, 24, 28, 0.85)";
      ctx.beginPath();
      ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 18);
      ctx.fill();
      ctx.strokeStyle = st.active && st.timeLeft <= 12 ? "#ef4444" : "#f59e0b";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = st.active ? "#fde68a" : "#cbd5e1";
      ctx.font = '800 34px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = st.active
        ? `FORNECEDOR · ${st.unloaded}/${st.totalPallets} · ${Math.ceil(st.timeLeft)}s`
        : `PRÓXIMO FORNECEDOR · ${Math.max(1, Math.ceil(st.nextArriveIn))}s`;
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 36);
      texture.needsUpdate = true;
    }
  });

  return (
    <group>
      <group ref={ref} position={[SUPPLIER_DOCK.dockX - 7, 0, SUPPLIER_DOCK.z]}>
        <mesh castShadow position={[0, 1.35, 0]}>
          <boxGeometry args={[2.3, 2.3, 5.4]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[2.34, 0.35, 5.42]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, 0.95, 3.35]}>
          <boxGeometry args={[2.1, 1.6, 1.4]} />
          <meshStandardMaterial color="#d97706" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.25, 4.06]}>
          <boxGeometry args={[1.7, 0.55, 0.05]} />
          <meshStandardMaterial color="#93c5fd" roughness={0.2} />
        </mesh>
      </group>
      <sprite
        ref={sprite}
        position={[SUPPLIER_DOCK.x + 0.6, 2.55, SUPPLIER_DOCK.z]}
        scale={[3.8, 0.95, 1]}
      >
        <spriteMaterial map={badge.texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

function AgvControl({ splitActive = false }: { splitActive?: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  const lastText = useRef("");
  const show = useUI((s) => s.screen === "game" && !s.paused && !s.tutorial);
  const agvLevel = useUI(
    (s) => s.onlineRun?.config.agvLevel ?? (s.testMode || s.progress.agv ? s.progress.agv : 0),
  );
  const labelText = agvLevel > 0 ? `AGV · nível ${agvLevel} (Oficina)` : "AGV não adquirido";
  const spriteTex = useMemo(
    () =>
      splitActive ? signTexture(labelText, "#1b2226", agvLevel > 0 ? "#62cfa6" : "#f59e0b") : null,
    [splitActive, labelText, agvLevel],
  );
  useFrame(() => {
    const level = runtime.game?.logistics.delivery.agvLevel ?? 0;
    if (text.current) {
      const next = level > 0 ? `AGV · nível ${level} (Oficina)` : "AGV não adquirido";
      if (lastText.current !== next) {
        lastText.current = next;
        text.current.textContent = next;
      }
    }
  });
  return (
    <group position={[AGV_CONTROL.x, 0, AGV_CONTROL.z]}>
      <mesh castShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[0.65, 1, 0.5]} />
        <meshStandardMaterial color="#34434a" />
      </mesh>
      <mesh position={[0, 1, 0.1]} rotation-x={-0.3}>
        <boxGeometry args={[0.55, 0.35, 0.08]} />
        <meshStandardMaterial color="#62cfa6" emissive="#62cfa6" emissiveIntensity={0.4} />
      </mesh>
      {show && !splitActive && (
        <Html position={[0, 1.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <span
            ref={text}
            className="whitespace-nowrap rounded bg-background/90 px-2 py-1 text-[10px] font-bold text-success"
          />
        </Html>
      )}
      {show && splitActive && spriteTex && (
        <sprite position={[0, 1.6, 0]} scale={[2.2, 0.56, 1]}>
          <spriteMaterial map={spriteTex} transparent depthWrite={false} />
        </sprite>
      )}
    </group>
  );
}
function GuideArrow() {
  const ref = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);

  const applyForViewer = useCallback((viewerIdx: number) => {
    const g = runtime.game;
    const o = ref.current;
    if (!g || !o) return;
    const ui = useUI.getState();
    const index =
      runtime.splitActive || ui.onlineRole !== null
        ? viewerIdx
        : g.logistics.truck.driver >= 0
          ? g.logistics.truck.driver
          : 0;
    const target = guideDestination(g, index);
    const p = g.players[index];
    o.visible = Boolean(target && p);
    if (!target || !p) return;
    const dx = target.x - p.pos.x;
    const dz = target.z - p.pos.z;
    const distance = Math.max(0.01, Math.hypot(dx, dz));
    o.position.set(p.pos.x + (dx / distance) * 2, 0.14, p.pos.z + (dz / distance) * 2);
    o.rotation.y = Math.atan2(dx, dz);
    if (material.current) material.current.color.set(DELIVERY_COLORS[target.color]);
  }, []);

  useEffect(() => {
    runtime.viewportHooks.add(applyForViewer);
    return () => {
      runtime.viewportHooks.delete(applyForViewer);
    };
  }, [applyForViewer]);

  useFrame(() => {
    if (!runtime.splitActive) applyForViewer(useUI.getState().viewPlayer);
  });
  return (
    <group ref={ref} visible={false}>
      <mesh position={[0, 0, 0.3]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.38, 0.6, 3]} />
        <meshBasicMaterial ref={material} color="#3B82F6" />
      </mesh>
      <mesh position={[0, 0, -0.15]}>
        <boxGeometry args={[0.16, 0.05, 0.65]} />
        <meshBasicMaterial color="#f1dc85" />
      </mesh>
    </group>
  );
}
