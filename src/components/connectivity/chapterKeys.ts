import type { Chapter } from "@/lib/content/schema";

/** Camera keyframes for the connectivity story (no Three.js dependency). */
export interface Keyframe {
  target: [number, number];
  dist: number;
  polar: number;
  azimuth: number;
  route: number;
  labels: string[];
  zones: string[];
  focus: string;
}

/** Wide regional opening shot before Chapter 01. */
export const INTRO_KEY: Keyframe = { target: [67.5, 24.62], dist: 128, polar: 20, azimuth: 0, route: 0, labels: ["gharo", "karachi", "thatta"], zones: [], focus: "" };

export function chapterKeyframes(chapters: Chapter[], mobile: boolean): Keyframe[] {
  return [
    { ...INTRO_KEY, dist: INTRO_KEY.dist * (mobile ? 1.35 : 1) },
    ...chapters.map((c) => ({
      target: [c.targetLng, c.targetLat] as [number, number],
      dist: mobile ? c.mobileDistance || c.distance * 1.35 : c.distance,
      polar: c.polar,
      azimuth: c.azimuth,
      route: c.route,
      labels: c.labels,
      zones: c.zones,
      focus: c.focusLocationId,
    })),
  ];
}

