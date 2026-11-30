"use client";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useIsMobile, useReducedMotion } from "@/lib/hooks";
import { useSiteData } from "./SiteData";

const LenisContext = createContext<Lenis | null>(null);
export const useLenis = () => useContext(LenisContext);

/**
 * Single coordinated frame loop: Lenis is driven by GSAP's ticker and feeds ScrollTrigger.
 * Tuning comes from Admin → Animation Settings (validated ranges); touch devices use native
 * scrolling by default, which feels most responsive on phones.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const { settings } = useSiteData();
  const a = settings.animation;
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const pathname = usePathname();
  const enabled = a.smoothScroll && !(reduced && a.reducedMotion === "respect") && (!mobile || a.mobileSmoothScroll);

  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    if (!enabled) return;
    const instance = new Lenis({
      lerp: a.lerp,
      wheelMultiplier: a.wheelMultiplier,
      touchMultiplier: a.touchMultiplier,
      smoothWheel: true,
      syncTouch: false,
      anchors: { offset: -80 },
      autoRaf: false,
    });
    instance.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Lenis is a browser-only instance
    setLenis(instance);
    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      setLenis(null);
    };
  }, [enabled, a.lerp, a.wheelMultiplier, a.touchMultiplier]);

  // Reset scroll on route change and recalculate triggers once the new page has laid out.
  useEffect(() => {
    if (window.location.hash) return;
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(id);
  }, [pathname, lenis]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
