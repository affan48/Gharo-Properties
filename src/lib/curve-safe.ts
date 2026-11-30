import * as THREE from "three";

/**
 * Guards for Three.js curve sampling. `Curve.getPointAt(u)` / `getTangentAt(u)` index the curve's
 * control points from `u`; any u outside [0, 1] or NaN reads an undefined point and throws
 * ("Cannot read properties of undefined (reading 'x')").
 */

/** Largest frame delta used for animation (a hidden tab can report tens of seconds on resume). */
export const MAX_DT = 1 / 15;

export const safeDt = (dt: number) => (Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_DT) : 0);

export const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Mathematically correct wrap into [0, 1) — JS `%` keeps the sign of negative numbers. */
export function wrap01(v: number) {
  if (!Number.isFinite(v)) return 0;
  const w = v - Math.floor(v);
  return w >= 1 ? 0 : w;
}

export const clamp01 = (v: unknown) => (finite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Finite points with consecutive duplicates removed (zero-length segments give NaN tangents). */
export function cleanPoints(pts: THREE.Vector3[], minGap = 1e-6) {
  const out: THREE.Vector3[] = [];
  for (const p of pts) {
    if (!p || !finite(p.x) || !finite(p.y) || !finite(p.z)) continue;
    if (out.length && out[out.length - 1].distanceToSquared(p) < minGap * minGap) continue;
    out.push(p);
  }
  return out;
}

/** A Catmull-Rom curve only when there are ≥2 distinct finite points and a positive finite length. */
export function safeCatmullRom(pts: THREE.Vector3[], closed = false, type: "centripetal" | "chordal" | "catmullrom" = "centripetal", tension = 0.5) {
  const clean = cleanPoints(pts);
  if (clean.length < 2) return null;
  const c = new THREE.CatmullRomCurve3(clean, closed, type, tension);
  const len = c.getLength();
  return Number.isFinite(len) && len > 0 ? c : null;
}

/** getPointAt with the parameter clamped to [0, 1]; writes into `target` when given. */
export function pointAt(curve: THREE.Curve<THREE.Vector3>, u: number, target = new THREE.Vector3()) {
  return curve.getPointAt(clamp01(u), target);
}

/** Unit tangent at u, or `fallback` when the curve yields a degenerate/non-finite tangent. */
export function tangentAt(curve: THREE.Curve<THREE.Vector3>, u: number, target = new THREE.Vector3(), fallback = new THREE.Vector3(0, 0, 1)) {
  curve.getTangentAt(clamp01(u), target);
  if (!finite(target.x) || !finite(target.y) || !finite(target.z) || target.lengthSq() < 1e-12) return target.copy(fallback);
  return target.normalize();
}
