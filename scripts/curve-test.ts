/**
 * Regression test for the HeroTerrain traffic crash ("Cannot read properties of undefined (reading 'x')").
 *   npx tsx scripts/curve-test.ts
 */
import * as THREE from "three";
import { cleanPoints, pointAt, safeCatmullRom, safeDt, tangentAt, wrap01 } from "../src/lib/curve-safe";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, extra = "") => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
};
const pts = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(i * 2, Math.sin(i), i % 3));
const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.2);

// 1. reproduce the original bug: reverse-direction car, first frame after a long-hidden tab resumes
{
  const c = { t: 0.1, dir: -1, speed: 0.007 };
  const dt = 250; // tab hidden for ~4 minutes: R3F reports the whole gap as one frame delta
  const oldT = (c.t + c.dir * c.speed * dt + 1) % 1;
  let threw = false;
  try {
    curve.getPointAt(oldT);
  } catch {
    threw = true;
  }
  check("old formula produced t < 0 and crashed getPointAt (bug reproduced)", oldT < 0 && threw, `t=${oldT.toFixed(3)}`);
  const newT = wrap01(c.t + c.dir * c.speed * safeDt(dt));
  check("new wrap keeps t in [0,1) and sampling works", newT >= 0 && newT < 1 && Number.isFinite(pointAt(curve, newT).x), `t=${newT.toFixed(4)}`);
}
// 2. wrap01 edge cases
check("wrap01 handles negatives, >1, NaN, Infinity", wrap01(-0.25) === 0.75 && wrap01(1.5) === 0.5 && wrap01(NaN) === 0 && wrap01(Infinity) === 0 && wrap01(-1e-18) < 1);
// 3. dt clamping
check("safeDt clamps huge, negative and NaN deltas", safeDt(40) <= 1 / 15 && safeDt(-1) === 0 && safeDt(NaN) === 0 && safeDt(0.016) === 0.016);
// 4. long simulation with random dt spikes never produces NaN
{
  const cars = Array.from({ length: 46 }, (_, i) => ({ t: (i * 0.137) % 1, dir: i % 2 ? 1 : -1, speed: 0.004 + (i % 7) * 0.0005 }));
  let bad = 0;
  for (let f = 0; f < 20000; f++) {
    const dt = f % 997 === 0 ? 1e4 : f % 501 === 0 ? NaN : 0.016;
    for (const c of cars) {
      c.t = wrap01(c.t + c.dir * c.speed * safeDt(dt));
      const p = pointAt(curve, c.t);
      const tan = tangentAt(curve, c.t);
      if (![p.x, p.y, p.z, tan.x, tan.y, tan.z].every(Number.isFinite)) bad++;
    }
  }
  check("20,000 frames × 46 cars with dt spikes: no NaN/crash", bad === 0, `${bad} bad samples`);
}
// 5. degenerate / malformed road data
check("cleanPoints drops NaN and duplicate points", cleanPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(NaN, 0, 0), new THREE.Vector3(1, 0, 0)]).length === 2);
check("safeCatmullRom returns null for <2 distinct points", safeCatmullRom([new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)]) === null && safeCatmullRom([]) === null);
check("pointAt clamps out-of-range parameters", Number.isFinite(pointAt(curve, -3).x) && Number.isFinite(pointAt(curve, 7).x) && Number.isFinite(pointAt(curve, NaN).x));

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
