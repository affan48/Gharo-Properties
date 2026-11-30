"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

function subscribeMQ(query: string) {
  return (cb: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
}

export function useMediaQuery(query: string, serverValue = false) {
  return useSyncExternalStore(
    subscribeMQ(query),
    () => window.matchMedia(query).matches,
    () => serverValue
  );
}

export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");
export const useFinePointer = () => useMediaQuery("(hover: hover) and (pointer: fine)");
export const useIsMobile = () => useMediaQuery("(max-width: 767px)");

export type DeviceTier = "low" | "mid" | "high";

/** Rough GPU/CPU tier used to scale 3D complexity. */
export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>("mid");
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const cores = nav.hardwareConcurrency ?? 4;
    const mem = nav.deviceMemory ?? 4;
    const small = window.innerWidth < 768;
    const save = nav.connection?.saveData;
    let t: DeviceTier = "mid";
    if (save || cores <= 4 || mem <= 2) t = "low";
    else if (!small && cores >= 8 && mem >= 8) t = "high";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device capabilities only exist on the client
    setTier(t);
  }, []);
  return tier;
}

/** True while the element is near the viewport — used to suspend offscreen WebGL rendering. */
export function useInView<T extends Element>(ref: React.RefObject<T | null>, rootMargin = "200px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}
