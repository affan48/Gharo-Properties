"use client";
import { Canvas, useFrame, type CanvasProps } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import { assets } from "@/lib/assets";
import { useDeviceTier, useInView } from "@/lib/hooks";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Resolves an asset key after the first rendered frame. */
function FirstFrame({ id }: { id: string }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => assets.resolve(id));
  });
  return null;
}

type Props = Omit<CanvasProps, "children" | "frameloop" | "dpr"> & {
  children: React.ReactNode;
  /** registry key shown in the preloader */
  assetId?: string;
  fallback?: React.ReactNode;
  className?: string;
  /** render continuously while in view (default) or only on demand */
  demand?: boolean;
};

/**
 * Shared WebGL wrapper:
 *  - suspends rendering when offscreen (frameloop "never")
 *  - adaptive DPR scaled to device tier + runtime performance
 *  - WebGL capability fallback
 *  - reports real readiness to the preloader
 */
export default function CanvasShell({ children, assetId, fallback, className = "", demand, ...rest }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap, "300px");
  const tier = useDeviceTier();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [dprCap, setDprCap] = useState(1.75);

  useEffect(() => {
    const ok = hasWebGL();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capability probe needs the DOM
    setSupported(ok);
    if (ok && assetId) assets.register(assetId);
    return () => {
      if (assetId) assets.resolve(assetId);
    };
  }, [assetId]);

  const maxDpr = Math.min(tier === "low" ? 1.25 : tier === "mid" ? 1.5 : 2, dprCap);

  return (
    <div ref={wrap} className={`relative h-full w-full ${className}`}>
      {supported === false && fallback}
      {supported && (
        <Canvas
          dpr={[1, maxDpr]}
          frameloop={!inView ? "never" : demand ? "demand" : "always"}
          gl={{ antialias: tier !== "low", powerPreference: "high-performance", alpha: false, stencil: false }}
          {...rest}
        >
          <PerformanceMonitor onDecline={() => setDprCap((d) => Math.max(1, d - 0.25))} />
          <AdaptiveDpr pixelated={false} />
          {assetId && <FirstFrame id={assetId} />}
          {children}
        </Canvas>
      )}
    </div>
  );
}
