"use client";
import { useEffect, useRef, useState } from "react";
import { assets, intro } from "@/lib/assets";
import { gsap } from "@/lib/gsap";
import { LogoMark } from "./Logo";

const KEY = "gp-intro";
/** Upper bound so a stalled network request can never trap the visitor. */
const MAX_WAIT = 9000;

// Contour rings drawn procedurally (original artwork).
const contours = Array.from({ length: 9 }, (_, i) => {
  const r = 60 + i * 34;
  const pts: string[] = [];
  for (let a = 0; a <= 360; a += 10) {
    const rad = (a * Math.PI) / 180;
    const wobble = 1 + 0.07 * Math.sin(rad * 3 + i) + 0.04 * Math.cos(rad * 5 - i * 0.7);
    pts.push(`${(500 + Math.cos(rad) * r * 1.5 * wobble).toFixed(1)},${(500 + Math.sin(rad) * r * wobble).toFixed(1)}`);
  }
  return "M" + pts.join("L") + "Z";
});

const ridge = (() => {
  const p: string[] = ["M0,200"];
  for (let x = 0; x <= 1000; x += 20) {
    const y = 150 - 30 * Math.sin(x / 140) - 18 * Math.sin(x / 47 + 1) - 8 * Math.sin(x / 19);
    p.push(`L${x},${y.toFixed(1)}`);
  }
  p.push("L1000,200Z");
  return p.join("");
})();

export default function Preloader({ style = "contour" }: { style?: "contour" | "minimal" }) {
  const [active, setActive] = useState<boolean | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const ridgeRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let first = false;
    try {
      first = !sessionStorage.getItem(KEY);
    } catch {}
    if (!first) {
      document.documentElement.classList.remove("intro-pending");
      intro.markDone();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- session state only exists in the browser
      setActive(false);
      return;
    }
    setActive(true);
  }, []);

  useEffect(() => {
    if (!active) return;
    let shown = 0;
    let target = 0;
    let finished = false;
    let fontsReady = false;
    let pageReady = document.readyState === "complete";
    const start = performance.now();

    document.fonts?.ready.then(() => (fontsReady = true));
    const onLoad = () => (pageReady = true);
    window.addEventListener("load", onLoad);

    const compute = () => {
      const { pending, done } = assets.snapshot();
      const parts = [fontsReady ? 1 : 0, pageReady ? 1 : 0];
      const total = parts.length + pending + done;
      return (parts[0] + parts[1] + done) / total;
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {}
      const tl = gsap.timeline({
        onComplete: () => {
          setActive(false);
        },
      });
      tl.to(pctRef.current, { opacity: 0, duration: 0.4 })
        .to(ridgeRef.current, { scaleY: 2.4, opacity: 0, duration: 1.1, ease: "power2.inOut" }, "<")
        .to(root.current, { clipPath: "inset(0 0 100% 0)", duration: 1.2, ease: "expo.inOut" }, "-=0.6")
        .add(() => {
          document.documentElement.classList.remove("intro-pending");
          intro.markDone();
        }, "-=0.9");
    };

    let raf = 0;
    const loop = () => {
      target = compute();
      shown += (target - shown) * 0.12;
      if (target >= 1 && shown > 0.995) shown = 1;
      const pct = Math.round(shown * 100);
      if (pctRef.current) pctRef.current.textContent = String(pct).padStart(3, "0");
      if (ridgeRef.current) ridgeRef.current.style.transform = `scaleX(${0.2 + shown * 0.8})`;
      const elapsed = performance.now() - start;
      // Settle: either everything reported ready, or we hit the safety ceiling.
      if ((shown === 1 && elapsed > 500) || elapsed > MAX_WAIT) {
        finish();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", onLoad);
    };
  }, [active]);

  if (active === false) return null;

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[300] hidden flex-col items-center justify-center overflow-hidden bg-ink [.intro-pending_&]:flex"
      style={{ clipPath: "inset(0 0 0% 0)", display: active ? "flex" : undefined }}
      role="status"
      aria-live="polite"
      aria-label="Loading Gharo Properties"
    >
      <div className="arch-grid pointer-events-none absolute inset-0 opacity-60" />
      <svg viewBox="0 0 1000 1000" className={`pointer-events-none absolute h-[140vmax] w-[140vmax] opacity-40 ${style === "minimal" ? "hidden" : ""}`} aria-hidden>
        {contours.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={i === 3 ? "#B9A17C" : "#EAE8E1"}
            strokeOpacity={i === 3 ? 0.55 : 0.16}
            strokeWidth={0.8}
            pathLength={1}
            style={{
              strokeDasharray: 1,
              strokeDashoffset: 1,
              animation: `gp-draw 2.6s ${0.08 * i}s cubic-bezier(.22,1,.36,1) forwards`,
            }}
          />
        ))}
      </svg>

      <div className="relative flex flex-col items-center gap-6">
        <LogoMark className="h-14 w-14 text-bone" />
        <div className="text-center">
          <p className="font-display text-2xl font-light tracking-[-0.02em]">Gharo Properties</p>
          <p className="t-label mt-2 text-mist">Beyond Land. Towards Opportunity.</p>
        </div>
      </div>

      <div className="pad-x absolute inset-x-0 bottom-0">
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="h-[18vh] w-full" aria-hidden>
          <g ref={ridgeRef} style={{ transformOrigin: "50% 100%", transform: "scaleX(0.2)" }}>
            <path d={ridge} fill="#0B1B2D" stroke="#B9A17C" strokeOpacity="0.5" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        <div className="flex items-end justify-between border-t hairline py-5">
          <span className="t-coord text-mist">24.7418°N 67.5853°E</span>
          <span className="font-mono text-5xl font-light tabular-nums tracking-tight md:text-7xl">
            <span ref={pctRef}>000</span>
            <span className="text-gold">%</span>
          </span>
          <span className="t-coord hidden text-mist sm:inline">Gharo · Sindh</span>
        </div>
      </div>
      <style>{`@keyframes gp-draw{to{stroke-dashoffset:0}}`}</style>
    </div>
  );
}
