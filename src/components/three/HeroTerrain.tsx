"use client";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import CanvasShell from "./CanvasShell";
import { makeProjector } from "@/lib/geo";
import heroFrame from "@/data/geo/hero-frame.json";
import regionFrame from "@/data/geo/frame.json";
import roadsJson from "@/data/geo/roads.json";
import { rng } from "./noise";
import { useDeviceTier } from "@/lib/hooks";
import { gsap } from "@/lib/gsap";
import { intro } from "@/lib/assets";
import { clamp01, finite, pointAt, safeCatmullRom, safeDt, tangentAt, wrap01 } from "@/lib/curve-safe";

/* ---------------------------------------------------------------------------------------------
 * Realistic hero landscape of the actual Gharo surroundings.
 *  - Sentinel-2 cloudless 2016 (CC BY 4.0) texture of 67.49–67.71°E × 24.67–24.81°N
 *  - Real Terrarium elevation (−24…100 m) with gentle 1.6× vertical scale — Gharo is a flat coastal plain
 *  - N-5 asphalt ribbon following the OpenStreetMap alignment, with moving traffic
 *  - Billboard vegetation placed where the imagery shows vegetation
 *  - Detailed wind turbines towards the Gharo–Jhimpir wind corridor (north-east)
 *  - Late-afternoon sky, sun haze and atmospheric perspective; refined navy grade
 * 1 scene unit = 100 m.
 * ------------------------------------------------------------------------------------------- */

const WIDTH = 220; // 22 km
const P = makeProjector({ west: heroFrame.west, east: heroFrame.east, south: heroFrame.south, north: heroFrame.north, width: WIDTH });
const VERT = 1.6;
const M_TO_UNIT = 0.01 * VERT;

const SUN_DIR = new THREE.Vector3(-0.78, 0.2, 0.58).normalize(); // low western sun (late afternoon)
const HAZE = new THREE.Color("#7f8fa3");
const HAZE_WARM = new THREE.Color("#c9a57e");
const ZENITH = new THREE.Color("#0c2038");

type HeightData = { w: number; h: number; elev: Float32Array };

function useHeights(url: string) {
  const [data, setData] = useState<HeightData | null>(null);
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, 0, img.width, img.height).data;
      const elev = new Float32Array(img.width * img.height);
      for (let i = 0; i < elev.length; i++) elev[i] = heroFrame.elevMin + ((px[i * 4] * 256 + px[i * 4 + 1]) / 65535) * (heroFrame.elevMax - heroFrame.elevMin);
      if (alive) setData({ w: img.width, h: img.height, elev });
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return data;
}

function sampler(d: HeightData) {
  return (x: number, z: number) => {
    const u = Math.min(0.999, Math.max(0, x / P.width + 0.5)) * (d.w - 1);
    const v = Math.min(0.999, Math.max(0, z / P.height + 0.5)) * (d.h - 1);
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
    const g = (xx: number, yy: number) => d.elev[yy * d.w + xx];
    const e = g(x0, y0) * (1 - fx) * (1 - fy) + g(x0 + 1, y0) * fx * (1 - fy) + g(x0, y0 + 1) * (1 - fx) * fy + g(x0 + 1, y0 + 1) * fx * fy;
    return Math.max(-0.6, e) * M_TO_UNIT;
  };
}

/* ------------------------------- terrain ------------------------------- */

const terrainVert = /* glsl */ `
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormal;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const terrainFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec3 uSun; uniform vec3 uSunColor; uniform vec3 uSky;
  uniform vec3 uHaze; uniform vec3 uHazeWarm; uniform vec3 uCam;
  uniform float uFogDensity; uniform float uGrade; uniform float uEdgeFade;
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormal;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

  vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

  void main() {
    vec3 albedo = toLinear(texture2D(uMap, vUv).rgb);
    // high-frequency ground detail so close views don't read as a stretched photo
    float d = length(uCam - vWorld);
    vec3 n = normalize(vNormal);
    if (d < 40.0) {
      float detail = vnoise(vWorld.xz * 6.0) * 0.6 + vnoise(vWorld.xz * 23.0) * 0.4;
      albedo *= mix(1.0, 0.86 + 0.28 * detail, smoothstep(40.0, 4.0, d));
      // gentle micro-relief normal (close range only)
      n = normalize(vNormal + vec3(vnoise(vWorld.xz * 3.1) - 0.5, 0.0, vnoise(vWorld.zx * 3.3) - 0.5) * 0.08 * smoothstep(40.0, 10.0, d));
    }
    float sun = clamp(dot(n, uSun), 0.0, 1.0);
    float skyAmt = 0.55 + 0.45 * n.y;
    vec3 lit = albedo * (uSunColor * sun * 1.65 + uSky * skyAmt * 0.95);

    // refined navy grade — keep the land readable, cool the shadows
    float lum = dot(lit, vec3(0.2126, 0.7152, 0.0722));
    vec3 navy = vec3(0.012, 0.032, 0.07);
    vec3 graded = mix(lit, mix(navy, lit, smoothstep(0.0, 0.35, lum)), uGrade);
    graded = mix(vec3(lum), graded, 0.82);  // slight desaturation for an editorial tone

    // atmospheric perspective: warm haze toward the sun, cool elsewhere
    vec3 view = normalize(vWorld - uCam);
    float sunAmt = pow(max(dot(view, uSun * vec3(1.0, 0.0, 1.0)), 0.0), 6.0);
    vec3 haze = mix(uHaze, uHazeWarm, sunAmt * 0.75);
    float fog = 1.0 - exp(-pow(d * uFogDensity, 1.35));
    vec3 col = mix(graded, haze, clamp(fog, 0.0, 0.94));

    // blend the textured tile into the wider regional ground
    vec2 e = min(vUv, 1.0 - vUv);
    float edge = smoothstep(0.0, uEdgeFade, min(e.x, e.y));
    gl_FragColor = vec4(col, edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeTerrainMaterial(map: THREE.Texture, edgeFade: number, fog: number) {
  return new THREE.ShaderMaterial({
    vertexShader: terrainVert,
    fragmentShader: terrainFrag,
    transparent: edgeFade > 0,
    uniforms: {
      uMap: { value: map },
      uSun: { value: SUN_DIR },
      uSunColor: { value: new THREE.Color("#ffd9ae") },
      uSky: { value: new THREE.Color("#5e7590") },
      uHaze: { value: HAZE.clone().convertSRGBToLinear() },
      uHazeWarm: { value: HAZE_WARM.clone().convertSRGBToLinear() },
      uCam: { value: new THREE.Vector3() },
      uFogDensity: { value: fog },
      uGrade: { value: 0.38 },
      uEdgeFade: { value: edgeFade },
    },
  });
}

function Terrain({ heights, small }: { heights: HeightData; small: boolean }) {
  const map = useLoader(THREE.TextureLoader, small ? "/geo/hero-sat-sm.webp" : "/geo/hero-sat.webp");
  const { gl } = useThree();
  const seg = small ? 160 : 288;
  const height = useMemo(() => sampler(heights), [heights]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(P.width, P.height, seg, Math.round((seg * P.height) / P.width));
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [height, seg]);
  const mat = useMemo(() => {
    map.colorSpace = THREE.NoColorSpace; // linearised in shader
    map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    return makeTerrainMaterial(map, 0.035, 0.0085);
  }, [map, gl]);
  useFrame(({ camera }) => mat.uniforms.uCam.value.copy(camera.position));
  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);
  return <mesh geometry={geo} material={mat} renderOrder={1} />;
}

/** Wider ground using the real regional imagery, positioned geographically under the hero tile. */
function RegionGround() {
  const map = useLoader(THREE.TextureLoader, "/geo/region-sat.webp");
  const [x0, z0] = P.project(regionFrame.west, regionFrame.north);
  const [x1, z1] = P.project(regionFrame.east, regionFrame.south);
  const mat = useMemo(() => {
    map.colorSpace = THREE.NoColorSpace;
    const m = makeTerrainMaterial(map, 0, 0.0085);
    m.uniforms.uGrade.value = 0.5;
    return m;
  }, [map]);
  useFrame(({ camera }) => mat.uniforms.uCam.value.copy(camera.position));
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh position={[(x0 + x1) / 2, -0.08, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
    </mesh>
  );
}

/* ------------------------------- N-5 road ------------------------------- */

function useN5(height: (x: number, z: number) => number) {
  return useMemo(() => {
    const lines = (roadsJson.roads.find((r) => r.id === "n5")?.lines ?? []) as [number, number][][];
    const inside = lines
      .map((l) => l.filter(([lng, lat]) => lng > heroFrame.west - 0.05 && lng < heroFrame.east + 0.05 && lat > heroFrame.south - 0.03 && lat < heroFrame.north + 0.03))
      .filter((l) => l.length > 1);
    // longest continuous carriageway as the animated route
    const main = inside.sort((a, b) => b.length - a.length)[0] ?? [];
    const pts = main
      .filter((c) => Array.isArray(c) && finite(c[0]) && finite(c[1]))
      .map(([lng, lat]) => {
        const [x, z] = P.project(lng, lat);
        const y = height(x, z);
        return new THREE.Vector3(x, (finite(y) ? y : 0) + 0.035, z);
      });
    // null when road data is missing/malformed or degenerate: the road + traffic are then simply not drawn
    return { inside, curve: safeCatmullRom(pts, false, "centripetal", 0.2) };
  }, [height]);
}

function Road({ height }: { height: (x: number, z: number) => number }) {
  const { curve } = useN5(height);
  const geo = useMemo(() => {
    if (!curve) return null;
    const N = 900;
    const W = 0.13; // ~26 m dual carriageway
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const len = curve.getLength();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const p = pointAt(curve, t);
      const tan = tangentAt(curve, t);
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(W);
      for (const s of [-1, 1]) {
        const q = p.clone().addScaledVector(side, s);
        q.y = height(q.x, q.z) + 0.04;
        pos.push(q.x, q.y, q.z);
        uv.push(s < 0 ? 0 : 1, (t * len) / 0.12);
      }
      if (i < N) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [curve, height]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        uniforms: { uCam: { value: new THREE.Vector3() }, uHaze: { value: HAZE.clone().convertSRGBToLinear() } },
        vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vW; uniform vec3 uCam; uniform vec3 uHaze;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
          void main(){
            float x = vUv.x;
            vec3 asphalt = vec3(0.045, 0.05, 0.055) * (0.85 + 0.3 * hash(floor(vUv * vec2(40.0, 6.0))));
            float shoulder = smoothstep(0.0, 0.06, x) * smoothstep(1.0, 0.94, x);
            float median = 1.0 - smoothstep(0.0, 0.03, abs(x - 0.5));
            float edge = (1.0 - smoothstep(0.06, 0.075, x)) * smoothstep(0.045, 0.06, x) + (1.0 - smoothstep(0.06, 0.075, 1.0 - x)) * smoothstep(0.045, 0.06, 1.0 - x);
            float dash = step(0.5, fract(vUv.y * 0.35)) * ((1.0 - smoothstep(0.0, 0.012, abs(x - 0.27))) + (1.0 - smoothstep(0.0, 0.012, abs(x - 0.73))));
            vec3 col = mix(asphalt, vec3(0.16, 0.15, 0.13), median * 0.8);
            col += vec3(0.55, 0.53, 0.48) * (edge * 0.5 + dash * 0.35);
            float d = length(uCam - vW);
            col = mix(col, uHaze, clamp(1.0 - exp(-pow(d * 0.0085, 1.35)), 0.0, 0.94));
            gl_FragColor = vec4(col, shoulder * 0.92);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useFrame(({ camera }) => mat.uniforms.uCam.value.copy(camera.position));
  useEffect(() => () => {
    geo?.dispose();
    mat.dispose();
  }, [geo, mat]);
  if (!geo) return null;
  return (
    <>
      <mesh geometry={geo} material={mat} renderOrder={3} />
      {curve && <Traffic curve={curve} />}
    </>
  );
}

function Traffic({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const COUNT = 46;
  const ref = useRef<THREE.InstancedMesh>(null);
  const cars = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: COUNT }, () => ({ t: wrap01(r()), dir: r() > 0.5 ? 1 : -1, speed: 0.004 + r() * 0.003, truck: r() > 0.7 }));
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), tan: new THREE.Vector3(), side: new THREE.Vector3(), fwd: new THREE.Vector3(), z: new THREE.Vector3(0, 0, 1), car: new THREE.Vector3(0.022, 0.016, 0.05), truck: new THREE.Vector3(0.035, 0.016, 0.12) }), []);
  useFrame((_, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
    // Root cause of the old crash: after a tab is hidden for minutes, the first dt spans the whole gap; `(t - big + 1) % 1`
    // went negative (JS % keeps the sign) and getPointAt(t < 0) read an undefined control point.
    const dt = safeDt(rawDt);
    cars.forEach((c, i) => {
      const step = finite(c.speed) && (c.dir === 1 || c.dir === -1) ? c.dir * c.speed * dt : 0;
      c.t = wrap01(c.t + step);
      const p = pointAt(curve, c.t, tmp.p);
      const tan = tangentAt(curve, c.t, tmp.tan);
      tmp.side.set(-tan.z, 0, tan.x).normalize().multiplyScalar(c.dir > 0 ? 0.05 : -0.05);
      p.add(tmp.side);
      p.y += 0.02;
      q.setFromUnitVectors(tmp.z, tmp.fwd.copy(tan).multiplyScalar(c.dir));
      m.compose(p, q, c.truck ? tmp.truck : tmp.car);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.set(c.dir > 0 ? "#fff1d8" : "#ff8a64"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]} frustumCulled={false} renderOrder={4}>
      <boxGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ------------------------------- vegetation ------------------------------- */

function treeTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const g = c.getContext("2d")!;
  const r = rng(5);
  // trunk
  g.fillStyle = "#3b3226";
  g.fillRect(60, 104, 8, 56);
  // crown: clustered leaf blobs (acacia / neem silhouettes common on the Sindh plain)
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * 46;
    const x = 64 + Math.cos(a) * rad * 1.15;
    const y = 62 + Math.sin(a) * rad * 0.72;
    const s = 9 + r() * 12;
    const shade = 40 + r() * 38;
    g.fillStyle = `rgb(${shade * 0.72},${shade * 0.95},${shade * 0.55})`;
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  // soft top light
  const grd = g.createLinearGradient(0, 0, 0, 120);
  grd.addColorStop(0, "rgba(255,226,180,0.22)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Vegetation({ height, max }: { height: (x: number, z: number) => number; max: number }) {
  const [pts, setPts] = useState<[number, number][] | null>(null);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    let alive = true;
    fetch("/geo/hero-veg.json")
      .then((r) => r.json())
      .then((d) => alive && setPts(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const tex = useMemo(() => treeTexture(), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: false,
        alphaTest: 0.5,
        uniforms: { uMap: { value: tex }, uCam: { value: new THREE.Vector3() }, uHaze: { value: HAZE.clone().convertSRGBToLinear() }, uSun: { value: SUN_DIR } },
        // cylindrical billboard: rotates around Y to face the camera
        vertexShader: `varying vec2 vUv; varying vec3 vW;
          void main(){
            vUv = uv;
            vec3 base = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float sx = length(instanceMatrix[0].xyz); float sy = length(instanceMatrix[1].xyz);
            vec3 toCam = cameraPosition - base; toCam.y = 0.0; toCam = normalize(toCam);
            vec3 right = vec3(toCam.z, 0.0, -toCam.x);
            vec3 w = base + right * position.x * sx + vec3(0.0, 1.0, 0.0) * (position.y + 0.5) * sy;
            vW = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vW; uniform sampler2D uMap; uniform vec3 uCam; uniform vec3 uHaze; uniform vec3 uSun;
          void main(){
            vec4 t = texture2D(uMap, vUv);
            if (t.a < 0.5) discard;
            vec3 c = pow(t.rgb, vec3(2.2)) * (0.75 + 0.5 * max(0.0, uSun.y + 0.3));
            float d = length(uCam - vW);
            c = mix(c, uHaze, clamp(1.0 - exp(-pow(d * 0.0085, 1.35)), 0.0, 0.94));
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [tex]
  );
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh || !pts) return;
    const r = rng(9);
    const m = new THREE.Matrix4();
    const list = pts.length > max ? pts.filter((_, i) => i % Math.ceil(pts.length / max) === 0) : pts;
    list.forEach(([u, v], i) => {
      const x = (u - 0.5) * P.width + (r() - 0.5) * 0.15;
      const z = (v - 0.5) * P.height + (r() - 0.5) * 0.15;
      const h = 0.09 + r() * 0.08; // 9–17 m trees
      m.makeScale(h * (0.8 + r() * 0.3), h, 1).setPosition(x, height(x, z) - 0.005, z);
      mesh.setMatrixAt(i, m);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [pts, height, max]);
  useFrame(({ camera }) => mat.uniforms.uCam.value.copy(camera.position));
  useEffect(() => () => {
    tex.dispose();
    mat.dispose();
  }, [tex, mat]);
  return (
    <instancedMesh ref={ref} args={[undefined, mat, max]} frustumCulled={false} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  );
}

/* ------------------------------- wind turbines ------------------------------- */

/** Tapered, twisted blade from airfoil-like cross sections (length 1 along +Y). */
function bladeGeometry() {
  const sections = 14;
  const ring = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s <= sections; s++) {
    const t = s / sections;
    const chord = (t < 0.12 ? 0.05 + t * 0.6 : 0.12 * (1 - t) + 0.015) ;
    const thick = chord * (0.28 - 0.18 * t);
    const twist = (1 - t) * 0.35;
    for (let k = 0; k < ring; k++) {
      const a = (k / ring) * Math.PI * 2;
      const x0 = Math.cos(a) * chord * 0.5 + chord * 0.12;
      const z0 = Math.sin(a) * thick * 0.5 * (Math.cos(a) > 0 ? 0.6 : 1.0);
      pos.push(x0 * Math.cos(twist) - z0 * Math.sin(twist), t, x0 * Math.sin(twist) + z0 * Math.cos(twist));
    }
  }
  for (let s = 0; s < sections; s++)
    for (let k = 0; k < ring; k++) {
      const a = s * ring + k, b = s * ring + ((k + 1) % ring), c = a + ring, d = b + ring;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function Turbines({ count, height }: { count: number; height: (x: number, z: number) => number }) {
  const rotors = useRef<THREE.Group[]>([]);
  const lights = useRef<THREE.MeshBasicMaterial>(null);
  const assets = useMemo(() => {
    const towerPts = Array.from({ length: 12 }, (_, i) => new THREE.Vector2(0.022 - (i / 11) * 0.01, (i / 11) * 0.8));
    return {
      tower: new THREE.LatheGeometry(towerPts, 18),
      nacelle: new THREE.CapsuleGeometry(0.018, 0.07, 6, 12).rotateX(Math.PI / 2),
      spinner: new THREE.ConeGeometry(0.014, 0.03, 14).rotateX(Math.PI / 2),
      blade: bladeGeometry().scale(0.42, 0.42, 0.42),
      mat: new THREE.MeshStandardMaterial({ color: "#e4e7ea", roughness: 0.55, metalness: 0.05 }),
      beacon: new THREE.SphereGeometry(0.008, 8, 8),
    };
  }, []);
  // north-east of Gharo, towards the Gharo–Jhimpir wind corridor (atmospheric context, not mapped positions)
  const items = useMemo(() => {
    const r = rng(23);
    const [gx, gz] = P.project(67.581, 24.7409);
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / 7);
      const col = i % 7;
      const x = gx + 70 + col * 5.2 + row * 2.6 + (r() - 0.5) * 1.2;
      const z = gz - 62 - row * 6 + col * -1.4 + (r() - 0.5) * 1.2;
      return { x, z, y: height(x, z), phase: r() * Math.PI * 2, speed: 0.55 + r() * 0.2, yaw: 0.9 + (r() - 0.5) * 0.08 };
    });
  }, [count, height]);
  useFrame((s, dt) => {
    rotors.current.forEach((g, i) => g && (g.rotation.z -= safeDt(dt) * items[i].speed));
    if (lights.current) lights.current.opacity = Math.sin(s.clock.elapsedTime * 2.1) > 0.7 ? 1 : 0.15;
  });
  useEffect(() => () => Object.values(assets).forEach((a) => a.dispose()), [assets]);
  return (
    <group>
      {items.map((t, i) => (
        <group key={i} position={[t.x, t.y, t.z]} rotation={[0, t.yaw, 0]}>
          <mesh geometry={assets.tower} material={assets.mat} />
          <mesh geometry={assets.nacelle} material={assets.mat} position={[0, 0.81, -0.012]} />
          <mesh geometry={assets.beacon} position={[0, 0.83, -0.03]}>
            <meshBasicMaterial ref={i === 0 ? lights : undefined} color="#ff4b33" transparent toneMapped={false} />
          </mesh>
          <group
            position={[0, 0.81, 0.045]}
            rotation={[0, 0, t.phase]}
            ref={(g) => {
              if (g) rotors.current[i] = g;
            }}
          >
            <mesh geometry={assets.spinner} material={assets.mat} />
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={assets.blade} material={assets.mat} rotation={[0, 0, (k * Math.PI * 2) / 3]} />
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------- sky ------------------------------- */

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uSun: { value: SUN_DIR },
          uZenith: { value: ZENITH.clone().convertSRGBToLinear() },
          uHorizon: { value: HAZE.clone().convertSRGBToLinear() },
          uWarm: { value: HAZE_WARM.clone().convertSRGBToLinear() },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }`,
        fragmentShader: `uniform vec3 uSun; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uWarm; varying vec3 vDir;
          void main(){
            float h = max(vDir.y, 0.0);
            vec3 c = mix(uHorizon, uZenith, pow(h, 0.42));
            float s = max(dot(normalize(vDir), uSun), 0.0);
            c = mix(c, uWarm, pow(s, 5.0) * (1.0 - h) * 0.9);
            c += vec3(1.0, 0.86, 0.66) * pow(s, 380.0) * 2.5;       // sun disc
            c += uWarm * pow(s, 22.0) * 0.35;                          // glow
            c = mix(c, uHorizon * 0.8, smoothstep(0.0, -0.08, vDir.y)); // below horizon
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[1000, 48, 24]} />
    </mesh>
  );
}

/* ------------------------------- camera ------------------------------- */

const [GX, GZ] = P.project(67.581, 24.7409);
// Drone path: wide elevated view from the south-west over the creek → advance east along the N-5, descending.
const PATH = [
  { pos: new THREE.Vector3(GX - 34, 26, GZ + 58), look: new THREE.Vector3(GX + 18, 0, GZ - 18) },
  { pos: new THREE.Vector3(GX - 10, 15, GZ + 30), look: new THREE.Vector3(GX + 26, 0, GZ - 6) },
  { pos: new THREE.Vector3(GX + 16, 6.5, GZ + 12), look: new THREE.Vector3(GX + 46, 0.4, GZ - 2) },
  { pos: new THREE.Vector3(GX + 36, 3.2, GZ + 4), look: new THREE.Vector3(GX + 70, 0.6, GZ - 8) },
];
const INTRO = { pos: new THREE.Vector3(GX - 60, 60, GZ + 110), look: new THREE.Vector3(GX + 10, 0, GZ - 20) };
const posCurve = safeCatmullRom(PATH.map((p) => p.pos))!;
const lookCurve = safeCatmullRom(PATH.map((p) => p.look))!;

function CameraRig({ progress, reduced }: { progress: React.RefObject<number>; reduced: boolean }) {
  const { camera, pointer } = useThree();
  const introT = useRef(reduced ? 0 : intro.isDone() ? 0.25 : 1);
  const cur = useRef({ pos: PATH[0].pos.clone(), look: PATH[0].look.clone() });
  const goalP = useMemo(() => new THREE.Vector3(), []);
  const goalL = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    if (reduced) return;
    const o = introT;
    return intro.onDone(() => gsap.to(o, { current: 0, duration: 3.6, ease: "power2.inOut" }));
  }, [reduced]);
  useFrame((_, dt) => {
    const p = clamp01(progress.current); // NaN-safe: getPointAt(NaN) throws
    const e = p * p * (3 - 2 * p);
    pointAt(posCurve, e, goalP);
    pointAt(lookCurve, e, goalL);
    const it = introT.current;
    if (it > 0) {
      goalP.lerp(INTRO.pos, it);
      goalL.lerp(INTRO.look, it);
    }
    if (!reduced) {
      goalP.x += pointer.x * 1.2;
      goalP.y += pointer.y * 0.5;
    }
    const k = 1 - Math.exp(-safeDt(dt) * 3);
    cur.current.pos.lerp(goalP, k);
    cur.current.look.lerp(goalL, k);
    camera.position.copy(cur.current.pos);
    camera.lookAt(cur.current.look);
  });
  return null;
}

/* ------------------------------- scene ------------------------------- */

function Scene({ progress, reduced, tier }: { progress: React.RefObject<number>; reduced: boolean; tier: "low" | "mid" | "high" }) {
  const heights = useHeights("/geo/hero-height.png");
  const height = useMemo(() => (heights ? sampler(heights) : null), [heights]);
  if (!heights || !height) return null;
  const small = tier === "low";
  return (
    <>
      <Sky />
      <hemisphereLight args={["#9fb4cc", "#2a2a22", 0.55]} />
      <directionalLight position={SUN_DIR.clone().multiplyScalar(100)} intensity={2.1} color="#ffd8ab" />
      <RegionGround />
      <Terrain heights={heights} small={small} />
      <Road height={height} />
      <Vegetation height={height} max={tier === "low" ? 1200 : tier === "mid" ? 2600 : 3800} />
      <Turbines count={tier === "low" ? 7 : 14} height={height} />
      <CameraRig progress={progress} reduced={reduced} />
    </>
  );
}

export default function HeroTerrain({ progress, reduced, fallback }: { progress: React.RefObject<number>; reduced: boolean; fallback?: React.ReactNode }) {
  const tier = useDeviceTier();
  return (
    <CanvasShell
      assetId="hero"
      fallback={fallback}
      camera={{ fov: 36, near: 0.05, far: 2400, position: [INTRO.pos.x, INTRO.pos.y, INTRO.pos.z] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
        scene.background = HAZE.clone();
      }}
    >
      <Suspense fallback={null}>
        <Scene progress={progress} reduced={reduced} tier={tier} />
      </Suspense>
    </CanvasShell>
  );
}
