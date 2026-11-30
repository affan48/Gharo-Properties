"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  gsap.defaults({ ease: "power3.out", duration: 1.2 });
}

export { gsap, ScrollTrigger, useGSAP };

/** Easing presets shared across timelines */
export const EASE = {
  cine: "expo.out",
  soft: "power2.inOut",
  reveal: "power4.out",
};
