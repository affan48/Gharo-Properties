"use client";
import { CameraControls, Html, Line } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Line2 } from "three-stdlib";
import CanvasShell from "@/components/three/CanvasShell";
import { loadRegion, RegionTerrain, type RegionData, type TerrainUniforms } from "@/components/three/region";
import { corridor } from "@/data/geo";
import type { GeoLocation } from "@/data/types";
import type { Keyframe } from "./chapterKeys";
import { useGeoLayers, type ClientGeoLayers } from "@/components/map/useGeoLayers";
import { formatCoord } from "@/lib/geo";

const FOG = new THREE.Color("#0a1726");
const GOLD = "#B9A17C";
const D2R = Math.PI / 180;
const tmp = new THREE.Vector3();

function camFor(region: RegionData, k: Keyframe) {
  const target = region.toWorld(k.target[0], k.target[1]);
  const p = k.polar * D2R;
  const a = k.azimuth * D2R;
  const pos = new THREE.Vector3(target.x + Math.sin(p) * Math.sin(a) * k.dist, target.y + Math.cos(p) * k.dist, target.z + Math.sin(p) * Math.cos(a) * k.dist);
  return { pos, target };
}

const ease = (t: number) => t * t * (3 - 2 * t);
function blend(s: number, n: number) {
  const i = Math.min(n - 2, Math.max(0, Math.floor(s)));
  const f = THREE.MathUtils.clamp(s - i, 0, 1);
  return { i, t: ease(THREE.MathUtils.smoothstep(f, 0.15, 0.85)) };
}

/* ------------------------------ layers ------------------------------ */

function Roads({ region, layers }: { region: RegionData; layers: ClientGeoLayers }) {
  const sets = useMemo(
    () => layers.routes.map((r) => ({ ...r, pts: r.lines.map((l) => l.map(([lng, lat]) => region.toWorld(lng, lat, 0.03))) })),
    [region, layers]
  );
  return (
    <group>
      {sets.map((r) =>
        r.pts.map((pts, i) => (
          <Line
            key={`${r.id}-${i}`}
            points={pts}
            color={r.status === "planned" ? GOLD : r.ref === "N-5" || r.id === "n5" ? "#F2EFE6" : "#A9B6C6"}
            transparent
            opacity={r.ref === "N-5" || r.id === "n5" ? 0.55 : 0.4}
            lineWidth={r.ref === "N-5" || r.id === "n5" ? 1.3 : 1}
            dashed={r.status !== "existing"}
            dashSize={0.3}
            gapSize={0.2}
          />
        ))
      )}
    </group>
  );
}

function Route({ region, routeRef }: { region: RegionData; routeRef: React.RefObject<number> }) {
  const line = useRef<Line2>(null);
  const pts = useMemo(() => corridor.path.map(([lng, lat]) => region.toWorld(lng, lat, 0.06)), [region]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.1), [pts]);
  const pulses = useRef<THREE.Mesh[]>([]);
  const segs = pts.length - 1;
  useFrame((state) => {
    const rr = routeRef.current;
    const r = THREE.MathUtils.clamp(typeof rr === "number" && Number.isFinite(rr) ? rr : 0, 0, 1); // NaN-safe: getPointAt(NaN) throws
    const geo = line.current?.geometry as (THREE.InstancedBufferGeometry & { instanceCount: number }) | undefined;
    if (geo) geo.instanceCount = Math.max(0, Math.round(segs * r));
    if (line.current) line.current.visible = r > 0.001;
    const t = state.clock.elapsedTime;
    pulses.current.forEach((m, i) => {
      if (!m) return;
      const u = ((t * 0.04 + i / pulses.current.length) % 1) * r;
      m.visible = r > 0.02;
      m.position.copy(curve.getPointAt(Math.min(0.999, u)));
      m.scale.setScalar(THREE.MathUtils.clamp(m.position.distanceTo(state.camera.position) * 0.004, 0.03, 0.5));
    });
  });
  return (
    <group>
      <Line ref={line} points={pts} color={GOLD} lineWidth={2.2} transparent opacity={0.95} />
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(m) => void (m && (pulses.current[i] = m))}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#F3E6CC" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

const zoneColor: Record<string, string> = { industrial: "#A9B6C6", port: "#EAE8E1", energy: "#A9B6C6", wind: GOLD, heritage: "#C9B48F", agricultural: "#8FA67F" };

function Zones({ region, active, layers }: { region: RegionData; active: string[]; layers: ClientGeoLayers }) {
  const data = useMemo(() => layers.zones.map((z) => ({ ...z, pts: z.rings.map((ring) => ring.map(([lng, lat]) => region.toWorld(lng, lat, 0.04))) })), [region, layers]);
  return (
    <group>
      {data.map((z) =>
        z.pts.map((ring, i) =>
          ring.length > 2 ? (
            <Line
              key={`${z.id}-${i}`}
              points={ring}
              color={zoneColor[z.kind] ?? "#A9B6C6"}
              lineWidth={active.includes(z.kind) ? 1.4 : 0.7}
              transparent
              opacity={active.includes(z.kind) ? 0.95 : 0.12}
              dashed={z.kind === "wind" || z.status !== "existing"}
              dashSize={0.12}
              gapSize={0.08}
            />
          ) : null
        )
      )}
    </group>
  );
}

/** Distance chips on the N-5 legs (Chapter 03), from OSM-measured corridor legs. */
function DistanceChips({ region, visible, portal }: { region: RegionData; visible: boolean; portal: React.RefObject<HTMLElement> }) {
  const chips = useMemo(
    () =>
      corridor.legs.map((l) => {
        const a = corridor.stops.find((s) => s.id === l.from)!.at;
        const b = corridor.stops.find((s) => s.id === l.to)!.at;
        return { key: l.from + l.to, km: l.km, p: region.toWorld((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.4) };
      }),
    [region]
  );
  return (
    <>
      {chips.map((c) => (
        <Html key={c.key} position={c.p} center portal={portal} zIndexRange={[20, 0]} style={{ pointerEvents: "none", opacity: visible ? 1 : 0, transition: "opacity .6s" }}>
          <span className="whitespace-nowrap rounded-full border border-gold/40 bg-ink/85 px-2 py-0.5 font-mono text-[9px] tracking-[0.08em] text-gold">≈ {c.km} km</span>
        </Html>
      ))}
    </>
  );
}

/* ------------------------------ markers ------------------------------ */

function Markers({
  region,
  locations,
  primaryId,
  visible,
  focus,
  interactive,
  selected,
  onSelect,
  showCard,
  portal,
}: {
  region: RegionData;
  locations: GeoLocation[];
  primaryId: string;
  visible: string[];
  focus: string;
  interactive: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  showCard: boolean;
  portal: React.RefObject<HTMLElement>;
}) {
  const items = useMemo(() => locations.map((l) => ({ ...l, p: region.toWorld(l.lng, l.lat, 0.05) })), [region, locations]);
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  const labelEls = useRef<Record<string, HTMLElement | null>>({});
  const rings = useRef<THREE.Mesh[]>([]);
  const primary = items.find((i) => i.id === primaryId) ?? items[0];
  const { size } = useThree();
  const acc = useRef(0);

  useFrame((state, dt) => {
    const cam = state.camera;
    dots.current.forEach((d) => d && d.scale.setScalar(THREE.MathUtils.clamp(d.getWorldPosition(tmp).distanceTo(cam.position) * 0.0055, 0.02, 0.9)));
    const pd = primary.p.distanceTo(cam.position);
    rings.current.forEach((r, i) => {
      if (!r) return;
      const t = ((state.clock.elapsedTime * 0.45 + i * 0.5) % 1);
      r.scale.setScalar(pd * (0.012 + t * 0.03));
      (r.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
    });

    // Label collision pass (throttled): higher priority wins, overlapping labels hide.
    acc.current += dt;
    if (acc.current < 0.12) return;
    acc.current = 0;
    const order = items
      .filter((l) => interactive || visible.includes(l.id) || l.id === primaryId || l.id === selected)
      .map((l) => ({ l, rank: l.id === primaryId ? -3 : l.id === selected ? -2 : l.id === focus ? -1 : (l.priority ?? 5) }))
      .sort((a, b) => a.rank - b.rank);
    const placed: [number, number, number, number][] = [];
    const shown = new Set<string>();
    for (const { l } of order) {
      tmp.copy(l.p).project(cam);
      if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) continue;
      const x = (tmp.x * 0.5 + 0.5) * size.width + 8;
      const y = (-tmp.y * 0.5 + 0.5) * size.height - 9;
      const w = (l.short ?? l.name).length * 6.8 + (l.status !== "existing" ? 70 : 14);
      const box: [number, number, number, number] = [x, y, x + w, y + 18];
      if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      placed.push(box);
      shown.add(l.id);
    }
    for (const l of items) {
      const el = labelEls.current[l.id];
      if (!el) continue;
      const on = shown.has(l.id) && !(showCard && l.id === primaryId);
      el.style.opacity = on ? "1" : "0";
      el.style.pointerEvents = on && interactive ? "auto" : "none";
      el.tabIndex = on && interactive ? 0 : -1;
    }
  });

  return (
    <group>
      {/* Primary location: refined gold marker with concentric rings */}
      <group position={primary.p}>
        {[0, 1].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} ref={(m) => void (m && (rings.current[i] = m))}>
            <ringGeometry args={[0.92, 1, 64]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {items.map((l, i) => {
        const isPrimary = l.id === primaryId;
        const planned = l.status !== "existing";
        const show = interactive || visible.includes(l.id) || isPrimary || selected === l.id;
        const sizeMul = isPrimary ? 1.9 : l.markerSize === "sm" ? 0.8 : l.markerSize === "lg" ? 1.3 : 1;
        return (
          <group key={l.id} position={l.p}>
            <mesh visible={show && !planned} ref={(m) => void (dots.current[i] = m)}>
              <sphereGeometry args={[sizeMul, 14, 14]} />
              <meshBasicMaterial color={isPrimary ? GOLD : l.markerColor || "#EAE8E1"} toneMapped={false} />
            </mesh>
            {/* Html stays mounted (unmounting inside the R3F loop races React); visibility handled by the collision pass. */}
            <Html center={false} portal={portal} zIndexRange={[40, 0]} style={{ transform: "translate(7px,-50%)", visibility: show ? "visible" : "hidden" }}>
              <button
                type="button"
                ref={(el) => void (labelEls.current[l.id] = el)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(l.id);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="group flex items-center gap-1.5 whitespace-nowrap text-left opacity-0 transition-opacity duration-500"
                aria-label={`Show details for ${l.name}`}
                tabIndex={-1}
              >
                {planned && <span className="-ml-3 block h-[7px] w-[7px] shrink-0 rounded-full border border-dashed" style={{ borderColor: GOLD }} />}
                <span
                  className={`font-mono uppercase ${isPrimary ? "text-[11px] font-medium tracking-[0.2em] text-gold" : `text-[9.5px] tracking-[0.14em] ${selected === l.id ? "text-gold" : "text-bone/85"}`} ${interactive ? "group-hover:text-gold" : ""}`}
                  style={{ textShadow: "0 1px 6px rgba(7,19,33,.95)" }}
                >
                  {l.short ?? l.name}
                  {planned && <span className="ml-1 normal-case tracking-normal text-mist">({l.status === "planned" ? "planned" : "in development"})</span>}
                </span>
              </button>
            </Html>
          </group>
        );
      })}

      {/* Floating information card for the primary location */}
      <Html position={primary.p} portal={portal} zIndexRange={[50, 0]} style={{ pointerEvents: showCard ? "auto" : "none", opacity: showCard ? 1 : 0, transition: "opacity .7s cubic-bezier(.22,1,.36,1)", transform: "translate(18px,-100%)" }}>
        <div className="w-[260px] border border-gold/30 bg-ink/88 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur-md">
          <p className="t-label !text-[9px] text-gold">Primary location</p>
          <p className="mt-2 font-display text-2xl font-light tracking-[0.04em] text-bone">{primary.name.toUpperCase()}</p>
          <p className="text-sm text-bone/75">At the Centre of Connectivity.</p>
          <p className="t-coord mt-3 !text-[10px] text-mist">{formatCoord(primary.lng, primary.lat)}</p>
          <ul className="mt-3 space-y-1 text-[11.5px] leading-snug text-mist">
            {primary.facts.slice(0, 2).map((f) => (
              <li key={f} className="flex gap-2">
                <span className="mt-[7px] h-px w-2.5 shrink-0 bg-gold" />
                {f}
              </li>
            ))}
          </ul>
          {interactive && (
            <button className="t-label mt-3 !text-[9px] text-bone underline-offset-4 hover:text-gold hover:underline" onClick={() => onSelect(primary.id)}>
              Full details →
            </button>
          )}
        </div>
      </Html>
    </group>
  );
}

/* ------------------------------ director ------------------------------ */

function Director({
  region,
  keys,
  progress,
  interactive,
  selected,
  locations,
  resetKey,
  routeRef,
  uniforms,
  onStage,
}: {
  region: RegionData;
  keys: Keyframe[];
  progress: React.RefObject<number>;
  interactive: boolean;
  selected: string | null;
  locations: GeoLocation[];
  resetKey: number;
  routeRef: React.RefObject<number>;
  uniforms: React.RefObject<TerrainUniforms | null>;
  onStage: (i: number) => void;
}) {
  const { camera } = useThree();
  const controls = useRef<CameraControls>(null);
  const cams = useMemo(() => keys.map((k) => camFor(region, k)), [region, keys]);
  const cur = useRef({ pos: cams[0].pos.clone(), target: cams[0].target.clone() });
  const last = useRef(-2);
  const goal = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), []);
  const final = cams[cams.length - 1];

  useEffect(() => {
    const c = controls.current;
    if (!interactive || !c) return;
    c.setLookAt(cur.current.pos.x, cur.current.pos.y, cur.current.pos.z, cur.current.target.x, cur.current.target.y, cur.current.target.z, false);
    // The story ends on a close-up of Gharo; for free exploration, ease out to a regional overview that
    // frames the key locations so their labels are on screen (the collision pass then keeps the
    // highest-priority ones readable).
    const key = locations.filter((l) => (l.priority ?? 5) <= 6);
    const pts = (key.length >= 3 ? key : locations).map((l) => region.toWorld(l.lng, l.lat));
    if (pts.length < 2) return;
    const box = new THREE.Box3().setFromPoints(pts);
    const ctr = box.getCenter(new THREE.Vector3());
    const aspect = (camera as THREE.PerspectiveCamera).aspect || 1.6;
    const ext = Math.max(box.max.x - box.min.x, (box.max.z - box.min.z) * Math.max(1, aspect * 0.8));
    const d = THREE.MathUtils.clamp((ext * 0.95) / Math.min(1, aspect), 24, 165);
    const id = window.setTimeout(() => void c.setLookAt(ctr.x, ctr.y + d * 0.78, ctr.z + d * 0.62, ctr.x, ctr.y, ctr.z, true), 80);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when interactive mode starts
  }, [interactive]);
  useEffect(() => {
    const c = controls.current;
    if (!c || resetKey === 0) return;
    c.setLookAt(final.pos.x, final.pos.y, final.pos.z, final.target.x, final.target.y, final.target.z, true);
  }, [resetKey, final]);
  useEffect(() => {
    const c = controls.current;
    if (!c || !interactive || !selected) return;
    const l = locations.find((x) => x.id === selected);
    if (!l) return;
    const t = region.toWorld(l.lng, l.lat);
    c.setLookAt(t.x + 3, t.y + 12, t.z + 14, t.x, t.y, t.z, true);
  }, [selected, interactive, region, locations]);

  useFrame((_, dt) => {
    const pr = progress.current;
    const s = THREE.MathUtils.clamp(typeof pr === "number" && Number.isFinite(pr) ? pr : 0, 0, 1) * (keys.length - 1);
    const { i, t } = blend(s, keys.length);
    const stage = Math.round(s);
    if (stage !== last.current) {
      last.current = stage;
      onStage(stage);
    }
    routeRef.current = THREE.MathUtils.lerp(keys[i].route, keys[i + 1].route, t);
    const u = uniforms.current;
    if (u) {
      u.uRevealRadius.value = interactive ? 999 : THREE.MathUtils.lerp(70, 260, THREE.MathUtils.clamp(s, 0, 1));
      const g = region.toWorld(keys[1]?.target[0] ?? 67.58, keys[1]?.target[1] ?? 24.74);
      u.uRevealCenter.value.set(g.x, g.z);
      u.uContours.value = 0.35;
    }
    if (interactive) return;
    goal.pos.lerpVectors(cams[i].pos, cams[i + 1].pos, t);
    goal.target.lerpVectors(cams[i].target, cams[i + 1].target, t);
    const k = 1 - Math.exp(-dt * 3.2);
    cur.current.pos.lerp(goal.pos, k);
    cur.current.target.lerp(goal.target, k);
    camera.position.copy(cur.current.pos);
    camera.lookAt(cur.current.target);
  });

  return interactive ? (
    <CameraControls ref={controls} makeDefault minDistance={3} maxDistance={170} maxPolarAngle={Math.PI * 0.46} smoothTime={0.55} draggingSmoothTime={0.12} />
  ) : null;
}

/* ------------------------------ scene ------------------------------ */

type Props = {
  progress: React.RefObject<number>;
  keys: Keyframe[];
  locations: GeoLocation[];
  primaryId: string;
  interactive: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  resetKey: number;
  onStage: (i: number) => void;
  mobile: boolean;
  fallback?: React.ReactNode;
};

function Scene(props: Props & { portal: React.RefObject<HTMLElement> }) {
  const [region, setRegion] = useState<RegionData | null>(null);
  const [stage, setStage] = useState(0);
  const routeRef = useRef(0);
  const uniforms = useRef<TerrainUniforms | null>(null);
  const layers = useGeoLayers();
  const { onStage } = props;
  useEffect(() => {
    let alive = true;
    loadRegion().then((r) => alive && setRegion(r));
    return () => {
      alive = false;
    };
  }, []);
  if (!region) return null;
  const k = props.keys[Math.min(props.keys.length - 1, Math.max(0, stage))];
  const labels = props.mobile ? k.labels.slice(0, 4) : k.labels;
  const focusPrimary = k.focus === props.primaryId || stage === 0;
  return (
    <>
      <RegionTerrain region={region} fog={FOG} uniformsRef={uniforms} segments={props.mobile ? 180 : 256} />
      <Roads region={region} layers={layers} />
      <Zones region={region} layers={layers} active={props.interactive ? ["industrial", "port", "wind", "heritage", "energy"] : k.zones} />
      <Route region={region} routeRef={routeRef} />
      <DistanceChips region={region} portal={props.portal} visible={!props.interactive && k.route >= 1 && stage === 3} />
      <Markers
        region={region}
        locations={props.locations}
        primaryId={props.primaryId}
        visible={labels}
        focus={k.focus}
        interactive={props.interactive}
        selected={props.selected}
        onSelect={(id) => props.onSelect(id)}
        showCard={!props.mobile && ((props.interactive && props.selected === null) || (!props.interactive && focusPrimary && stage > 0))}
        portal={props.portal}
      />
      <Director
        region={region}
        keys={props.keys}
        progress={props.progress}
        interactive={props.interactive}
        selected={props.selected}
        locations={props.locations}
        resetKey={props.resetKey}
        routeRef={routeRef}
        uniforms={uniforms}
        onStage={(i) => {
          setStage(i);
          onStage(i);
        }}
      />
    </>
  );
}

export default function ConnectivityCanvas(props: Props) {
  // Stable overlay for drei <Html>, outside the R3F-managed container.
  const portal = useRef<HTMLDivElement>(null);
  return (
    <div className="relative h-full w-full">
      <CanvasShell
        fallback={props.fallback}
        camera={{ fov: 35, near: 0.1, far: 1400, position: [0, 120, 60] }}
        onCreated={({ scene, gl }) => {
          scene.background = FOG.clone();
          gl.toneMapping = THREE.NoToneMapping;
        }}
        onPointerMissed={() => props.interactive && props.onSelect(null)}
      >
        <Suspense fallback={null}>
          <Scene {...props} portal={portal as React.RefObject<HTMLElement>} />
        </Suspense>
      </CanvasShell>
      <div ref={portal} className="pointer-events-none absolute inset-0 overflow-hidden [&>div]:pointer-events-none [&_button]:pointer-events-auto" />
    </div>
  );
}

export { Roads, Zones, Route };
