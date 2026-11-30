"use client";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { safeDt } from "@/lib/curve-safe";
import CanvasShell from "@/components/three/CanvasShell";
import { loadRegion, RegionTerrain, type RegionData, type TerrainUniforms } from "@/components/three/region";
import { Roads, Route, Zones } from "@/components/connectivity/ConnectivityCanvas";
import { useSiteData } from "@/components/layout/SiteData";
import { useGeoLayers } from "@/components/map/useGeoLayers";

const FOG = new THREE.Color("#071321");
const SHOWN = ["karachi", "port-qasim", "dhabeji", "gharo", "gujjo", "thatta", "jhimpir", "keti-bandar"];

/** Fades a group in/out by scaling (cheap and material-agnostic). */
function Layer({ on, children }: { on: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const s = g.current.scale.y + ((on ? 1 : 0.0001) - g.current.scale.y) * 0.08;
    g.current.scale.set(1, s, 1);
    g.current.visible = s > 0.02;
  });
  return (
    <group ref={g} scale={[1, 0.0001, 1]}>
      {children}
    </group>
  );
}

function Rig({ region, progress }: { region: RegionData; progress: React.RefObject<number> }) {
  const { camera } = useThree();
  const center = useMemo(() => region.toWorld(67.55, 24.74), [region]);
  const cur = useRef(new THREE.Vector3(0, 60, 60));
  useFrame((state, dt) => {
    const p = progress.current ?? 0;
    const ang = -0.5 + p * 1.1 + Math.sin(state.clock.elapsedTime * 0.05) * 0.05;
    const dist = THREE.MathUtils.lerp(70, 34, p);
    const h = THREE.MathUtils.lerp(55, 22, p);
    const goal = new THREE.Vector3(center.x + Math.sin(ang) * dist, h, center.z + Math.cos(ang) * dist);
    cur.current.lerp(goal, 1 - Math.exp(-safeDt(dt) * 2));
    camera.position.copy(cur.current);
    camera.lookAt(center);
  });
  return null;
}

function Scene({ progress, stage, portal }: { progress: React.RefObject<number>; stage: number; portal: React.RefObject<HTMLElement> }) {
  const [region, setRegion] = useState<RegionData | null>(null);
  const uniforms = useRef<TerrainUniforms | null>(null);
  const routeRef = useRef(0);
  const layers = useGeoLayers();
  const { locations } = useSiteData();
  useEffect(() => {
    loadRegion().then(setRegion);
  }, []);
  useFrame(() => {
    const u = uniforms.current;
    if (u) {
      u.uSatMix.value += ((stage >= 3 ? 1 : 0) - u.uSatMix.value) * 0.05;
      u.uContours.value += ((stage === 0 ? 1 : 0.45) - u.uContours.value) * 0.05;
      u.uGrid.value += ((stage <= 1 ? 0.9 : 0.3) - u.uGrid.value) * 0.05;
    }
    routeRef.current += ((stage >= 3 ? 1 : 0) - routeRef.current) * 0.03;
  });
  if (!region) return null;
  return (
    <>
      <RegionTerrain region={region} fog={FOG} uniformsRef={uniforms} segments={200} />
      <Layer on={stage >= 1}>
        {locations
          .filter((l) => SHOWN.includes(l.id))
          .map((l) => (
            <group key={l.id} position={region.toWorld(l.lng, l.lat, 0.1)}>
              <mesh>
                <sphereGeometry args={[l.isBrand ? 0.2 : 0.11, 12, 12]} />
                <meshBasicMaterial color={l.isBrand ? "#B9A17C" : "#EAE8E1"} />
              </mesh>
              <Html
                portal={portal}
                style={{ pointerEvents: "none", transform: "translate(10px,-50%)", opacity: stage >= 1 ? 1 : 0, transition: "opacity .8s" }}
                zIndexRange={[20, 0]}
              >
                <span className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.16em] ${l.isBrand ? "text-gold" : "text-bone/80"}`}>{l.short}</span>
              </Html>
            </group>
          ))}
      </Layer>
      <Layer on={stage >= 2}>
        <Roads region={region} layers={layers} />
        <Zones region={region} layers={layers} active={["industrial", "port", "wind", "heritage"]} />
      </Layer>
      <Route region={region} routeRef={routeRef} />
      <Rig region={region} progress={progress} />
    </>
  );
}

export default function ApproachCanvas({ progress, stage }: { progress: React.RefObject<number>; stage: number }) {
  const portal = useRef<HTMLDivElement>(null);
  return (
    <div className="relative h-full w-full">
    <CanvasShell
      camera={{ fov: 35, near: 0.1, far: 800, position: [0, 60, 60] }}
      onCreated={({ scene }) => {
        scene.background = FOG.clone();
      }}
    >
      <Suspense fallback={null}>
        <Scene progress={progress} stage={stage} portal={portal as React.RefObject<HTMLElement>} />
      </Suspense>
    </CanvasShell>
    <div ref={portal} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
    </div>
  );
}
