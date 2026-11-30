"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Defers mounting heavy client features (WebGL scenes, maps) until they are near the viewport,
 * and keeps them mounted afterwards. Avoids creating several GPU contexts and downloading
 * large textures at page load.
 */
export default function MountWhenNear({ children, margin = "900px", className = "absolute inset-0", placeholder = null }: { children: React.ReactNode; margin?: string; className?: string; placeholder?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin, near]);
  return (
    <div ref={ref} className={className}>
      {near ? children : placeholder}
    </div>
  );
}
