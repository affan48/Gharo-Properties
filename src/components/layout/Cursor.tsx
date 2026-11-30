"use client";
import { useEffect, useRef } from "react";
import { useFinePointer, useReducedMotion } from "@/lib/hooks";

/** Subtle two-part cursor. Disabled on touch devices and for reduced motion. */
export default function Cursor() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const enabled = fine && !reduced;

  useEffect(() => {
    if (!enabled) return;
    const html = document.documentElement;
    html.classList.add("has-cursor");
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let scale = 1;
    let target = 1;
    let raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const el = (e.target as HTMLElement | null)?.closest?.("a,button,[data-cursor],input,textarea,select,canvas");
      const drag = el?.getAttribute("data-cursor") === "drag" || el?.tagName === "CANVAS";
      const field = !!el?.matches("input,textarea,select");
      target = !el ? 1 : field ? 0 : drag ? 2.2 : 1.8;
      if (ring.current) ring.current.dataset.mode = drag ? "drag" : "";
    };
    const leave = () => {
      x = -100;
      y = -100;
    };
    const loop = () => {
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      scale += (target - scale) * 0.14;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px,${ry}px,0) scale(${scale})`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(loop);
    return () => {
      html.classList.remove("has-cursor");
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[400]">
      <div ref={dot} className="absolute -left-[3px] -top-[3px] h-[6px] w-[6px] rounded-full bg-gold" />
      <div
        ref={ring}
        className="absolute -left-4 -top-4 h-8 w-8 rounded-full border border-bone/40 transition-[border-color] duration-300 data-[mode=drag]:border-gold/70"
      />
    </div>
  );
}
