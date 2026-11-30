"use client";
import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { safeDt } from "@/lib/curve-safe";
import { frame } from "@/data/geo";
import { makeProjector } from "@/lib/geo";

/* Real terrain of the Karachi – Thatta region, built from Terrarium DEM + Sentinel-2. */

export const SCENE_WIDTH = 100;
export const projector = makeProjector({ ...frame, width: SCENE_WIDTH });
/** km per scene unit (horizontal) */
export const KM_PER_UNIT = (((frame.east - frame.west) * 111.32 * Math.cos((24.6 * Math.PI) / 180)) / SCENE_WIDTH);
/** Vertical exaggeration — the coastal plain is very flat. */
export const EXAG = 3.5;
const elevToY = (m: number) => (m / 1000 / KM_PER_UNIT) * EXAG;

export interface RegionData {
  w: number;
  h: number;
  elev: Float32Array;
  /** height in scene units at world x,z */
  heightAt: (x: number, z: number) => number;
  /** project lng/lat to a Vector3 resting on the terrain */
  toWorld: (lng: number, lat: number, lift?: number) => THREE.Vector3;
}

const cache: { promise?: Promise<RegionData>; data?: RegionData } = {};

export function loadRegion(): Promise<RegionData> {
  if (cache.promise) return cache.promise;
  cache.promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, 0, img.width, img.height).data;
      const elev = new Float32Array(img.width * img.height);
      for (let i = 0; i < elev.length; i++) {
        const v = (px[i * 4] * 256 + px[i * 4 + 1]) / 65535;
        elev[i] = frame.elevMin + v * (frame.elevMax - frame.elevMin);
      }
      const w = img.width;
      const h = img.height;
      const sample = (u: number, v: number) => {
        const x = Math.min(w - 1.001, Math.max(0, u * (w - 1)));
        const y = Math.min(h - 1.001, Math.max(0, v * (h - 1)));
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const fx = x - x0, fy = y - y0;
        const a = elev[y0 * w + x0], b = elev[y0 * w + x0 + 1];
        const cc = elev[(y0 + 1) * w + x0], d = elev[(y0 + 1) * w + x0 + 1];
        return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + d) * fx * fy;
      };
      const heightAt = (x: number, z: number) => {
        const u = x / projector.width + 0.5;
        const v = z / projector.height + 0.5;
        return elevToY(Math.max(0, sample(u, v)));
      };
      const data: RegionData = {
        w,
        h,
        elev,
        heightAt,
        toWorld(lng, lat, lift = 0) {
          const [x, z] = projector.project(lng, lat);
          return new THREE.Vector3(x, heightAt(x, z) + lift, z);
        },
      };
      cache.data = data;
      resolve(data);
    };
    img.onerror = reject;
    img.src = "/geo/heightmap.png";
  });
  return cache.promise;
}

const vert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying float vDepth;
  varying float vElev;
  attribute float aElev;
  void main() {
    vUv = uv;
    vPos = position;
    vNormal = normal;
    vElev = aElev;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */ `
  precision highp float;
  uniform sampler2D uSat;
  uniform float uSatMix;
  uniform float uContours;
  uniform float uGrid;
  uniform vec3 uFog;
  uniform float uFogDensity;
  uniform vec2 uRevealCenter;
  uniform float uRevealRadius;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying float vDepth;
  varying float vElev;

  float aaLine(float d, float w) { float f = fwidth(d) * 1.2; return 1.0 - smoothstep(w, w + f, d); }

  void main() {
    vec3 n = normalize(vNormal);
    float diff = clamp(dot(n, normalize(vec3(-0.5, 0.8, -0.3))), 0.0, 1.0);
    bool water = vElev <= 0.5;

    // satellite: natural colour with a restrained navy grade (land stays readable)
    vec3 sat = pow(texture2D(uSat, vUv).rgb, vec3(2.2));
    float L = dot(sat, vec3(0.2126, 0.7152, 0.0722));
    vec3 navy = vec3(0.010, 0.028, 0.060);
    vec3 natural = mix(vec3(L), sat, 0.74);
    // highlight roll-off: bright desert sand and salt flats otherwise wash out to cream
    natural = natural / (1.0 + natural * 1.35) * 1.25;
    // cool the grade slightly toward the brand navy (keeps vegetation / water contrast)
    natural *= vec3(0.86, 0.9, 0.98);
    vec3 duo = mix(navy, natural, smoothstep(0.0, 0.4, L));
    duo = mix(duo, natural, 0.45);

    // architectural mode: flat navy relief
    vec3 arch = pow(mix(vec3(0.045, 0.105, 0.17), vec3(0.10, 0.20, 0.28), clamp(vElev / 260.0, 0.0, 1.0)), vec3(2.2));
    arch *= 0.7 + 0.5 * diff;

    vec3 col = mix(arch, duo * (0.76 + 0.26 * diff), uSatMix);

    if (water) {
      float depth = clamp(-vElev / 60.0, 0.0, 1.0);
      vec3 w = pow(mix(vec3(0.07, 0.14, 0.2), vec3(0.025, 0.06, 0.11), depth), vec3(2.2));
      w += 0.015 * sin(vPos.x * 3.0 + uTime * 0.5) * sin(vPos.z * 2.0 - uTime * 0.3);
      col = mix(w, col * 0.9, uSatMix * 0.45);
    }

    // contour lines every 20 m (major every 100 m)
    if (!water) {
      float c = vElev / 20.0;
      float cl = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), 1e-4);
      float major = step(abs(mod(vElev + 10.0, 100.0) - 10.0), 10.0);
      col = mix(col, vec3(0.725, 0.631, 0.486), (1.0 - min(cl * 1.6, 1.0)) * uContours * (0.05 + 0.1 * major));
    }

    // coastline accent
    float coast = 1.0 - smoothstep(0.0, 1.0, abs(vElev - 0.5) / max(fwidth(vElev) * 1.5, 1e-3));
    col = mix(col, vec3(0.32, 0.38, 0.45), coast * 0.22);

    // architectural grid (~5 km)
    vec2 g = abs(fract(vPos.xz / 4.0 + 0.5) - 0.5) * 4.0;
    col = mix(col, vec3(0.6, 0.7, 0.8), max(aaLine(g.x, 0.012), aaLine(g.y, 0.012)) * 0.035 * uGrid);

    // progressive reveal
    float d = distance(vPos.xz, uRevealCenter);
    float reveal = 1.0 - smoothstep(uRevealRadius * 0.85, uRevealRadius, d);
    col = mix(uFog * 0.9, col, reveal);
    float edge = aaLine(abs(d - uRevealRadius * 0.92), 0.06) * step(uRevealRadius, 400.0);
    col = mix(col, vec3(0.725, 0.631, 0.486), edge * 0.5);

    float fog = 1.0 - exp(-pow(vDepth * uFogDensity, 2.0)) * 1.0;
    fog *= 0.8;
    col = mix(col, uFog, clamp(fog, 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export type TerrainUniforms = {
  uSatMix: { value: number };
  uContours: { value: number };
  uGrid: { value: number };
  uRevealCenter: { value: THREE.Vector2 };
  uRevealRadius: { value: number };
  uFogDensity: { value: number };
};

export function RegionTerrain({
  region,
  fog,
  uniformsRef,
  segments = 256,
  onPointerDown,
}: {
  region: RegionData;
  fog: THREE.Color;
  uniformsRef?: React.RefObject<TerrainUniforms | null>;
  segments?: number;
  onPointerDown?: (e: { point: THREE.Vector3 }) => void;
}) {
  const sat = useLoader(THREE.TextureLoader, "/geo/region-sat.webp");
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(projector.width, projector.height, segments, Math.round((segments * projector.height) / projector.width));
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const elevAttr = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = x / projector.width + 0.5;
      const v = z / projector.height + 0.5;
      const xi = Math.min(region.w - 1, Math.max(0, Math.round(u * (region.w - 1))));
      const yi = Math.min(region.h - 1, Math.max(0, Math.round(v * (region.h - 1))));
      const e = region.elev[yi * region.w + xi];
      elevAttr[i] = e;
      pos.setY(i, e > 0 ? region.heightAt(x, z) : elevToY(e) * 0.35);
    }
    g.setAttribute("aElev", new THREE.BufferAttribute(elevAttr, 1));
    g.computeVertexNormals();
    return g;
  }, [region, segments]);

  const mat = useMemo(() => {
    sat.anisotropy = 8;
    sat.colorSpace = THREE.NoColorSpace;
    return new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: {
        uSat: { value: sat },
        uSatMix: { value: 1 },
        uContours: { value: 0.6 },
        uGrid: { value: 0.5 },
        uFog: { value: fog },
        uFogDensity: { value: 0.0032 },
        uRevealCenter: { value: new THREE.Vector2(0, 0) },
        uRevealRadius: { value: 999 },
        uTime: { value: 0 },
      },
    });
  }, [sat, fog]);

  useEffect(() => {
    if (uniformsRef) (uniformsRef as React.MutableRefObject<TerrainUniforms | null>).current = mat.uniforms as unknown as TerrainUniforms;
  }, [mat, uniformsRef]);

  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);

  useFrame((_, dt) => {
    mat.uniforms.uTime.value += safeDt(dt);
  });

  return <mesh geometry={geo} material={mat} onPointerDown={onPointerDown} />;
}
