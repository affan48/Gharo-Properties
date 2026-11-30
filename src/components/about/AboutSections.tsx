"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { Eyebrow } from "@/components/ui/Reveal";
import MountWhenNear from "@/components/ui/MountWhenNear";
import type { SectionContent } from "@/lib/content/schema";
import { useIsMobile } from "@/lib/hooks";
import { usePinnedScale } from "@/components/layout/SiteData";

const ApproachCanvas = dynamic(() => import("./ApproachCanvas"), { ssr: false });

/** Layered parallax hero background. */
export function ParallaxLayers() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("motion-ok")) return;
      ref.current?.querySelectorAll<HTMLElement>("[data-depth]").forEach((el) => {
        const d = Number(el.dataset.depth);
        gsap.to(el, { yPercent: d * 30, ease: "none", scrollTrigger: { trigger: ref.current, start: "top top", end: "bottom top", scrub: true } });
      });
    },
    { scope: ref }
  );
  const ridge = (seed: number, amp: number, base: number) => {
    let d = `M0,${base}`;
    for (let x = 0; x <= 1600; x += 20) d += `L${x},${(base - amp * (0.55 + 0.3 * Math.sin(x / 190 + seed) + 0.15 * Math.sin(x / 61 + seed * 3))).toFixed(1)}`;
    return d + "L1600,600L0,600Z";
  };
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden" aria-hidden>
      <div data-depth="0.6" className="absolute inset-[-10%]">
        <Image src="/images/aerial/thatta.webp" alt="" fill preload loading="eager" sizes="100vw" className="object-cover opacity-50" />
      </div>
      <svg data-depth="0.35" viewBox="0 0 1600 600" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[55%] w-full">
        <path d={ridge(2, 140, 420)} fill="#0B1B2D" opacity="0.85" />
      </svg>
      <svg data-depth="0.15" viewBox="0 0 1600 600" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
        <path d={ridge(5, 90, 500)} fill="#071321" stroke="#B9A17C" strokeOpacity="0.35" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-transparent to-ink" />
    </div>
  );
}

export function ApproachSequence({ content }: { content: SectionContent }) {
  const steps = content.items.map((i) => ({ n: i.n, t: i.title, d: i.text }));
  const mobile = useIsMobile();
  const scale = usePinnedScale(mobile);
  const sec = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [stage, setStage] = useState(0);
  useGSAP(
    () => {
      const st = ScrollTrigger.create({
        trigger: sec.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => {
          progress.current = s.progress;
          setStage(Math.min(steps.length - 1, Math.floor(s.progress * steps.length)));
        },
      });
      return () => st.kill();
    },
    { scope: sec, dependencies: [steps.length] }
  );
  if (!steps.length) return null;
  return (
    <section ref={sec} className="relative" style={{ height: `${Math.round(100 + steps.length * 70 * scale)}svh` }} aria-labelledby="approach-h">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0" data-cursor="drag">
          <MountWhenNear>
            <ApproachCanvas progress={progress} stage={stage} />
          </MountWhenNear>
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/60 to-transparent" />
        <div className="pad-x pointer-events-none relative flex h-full flex-col justify-center">
          <Eyebrow>
            <span id="approach-h">{content.eyebrow || "Our Approach"}</span>
          </Eyebrow>
          <ol className="mt-10 space-y-2">
            {steps.map((s, i) => (
              <li key={s.n} className="flex items-baseline gap-5">
                <span className={`t-coord transition-colors duration-500 ${i === stage ? "text-gold" : "text-mist/50"}`}>{s.n}</span>
                <span
                  className={`font-display text-[clamp(1.9rem,5vw,4.6rem)] font-light leading-[1.05] tracking-[-0.04em] transition-all duration-700 ease-[var(--ease-cine)] ${
                    i === stage ? "translate-x-0 text-bone" : i < stage ? "text-bone/25" : "text-bone/15"
                  }`}
                >
                  {s.t}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-10 h-24 max-w-sm">
            <AnimatePresence mode="wait">
              <motion.p key={stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5 }} className="text-mist">
                {steps[stage]?.d}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="mt-6 h-px w-48 bg-line">
            <motion.div className="h-px bg-gold" animate={{ width: `${((stage + 1) / steps.length) * 100}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Animated contour field (decorative, original). */
export function ContourField({ className = "" }: { className?: string }) {
  const rings = Array.from({ length: 14 }, (_, i) => {
    const r = 40 + i * 28;
    let d = "";
    for (let a = 0; a <= 360; a += 8) {
      const t = (a * Math.PI) / 180;
      const w = 1 + 0.08 * Math.sin(t * 3 + i * 0.6) + 0.05 * Math.cos(t * 5 - i);
      d += `${a ? "L" : "M"}${(500 + Math.cos(t) * r * 1.4 * w).toFixed(1)},${(400 + Math.sin(t) * r * w).toFixed(1)}`;
    }
    return d + "Z";
  });
  return (
    <svg viewBox="0 0 1000 800" className={className} aria-hidden>
      {rings.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={i % 5 === 0 ? "#B9A17C" : "#EAE8E1"}
          strokeOpacity={i % 5 === 0 ? 0.4 : 0.1}
          strokeWidth="0.8"
          pathLength={1}
          style={{ strokeDasharray: 1, animation: `gp-contour 4s ${i * 0.12}s cubic-bezier(.22,1,.36,1) both` }}
        />
      ))}
      <style>{`@keyframes gp-contour{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}`}</style>
    </svg>
  );
}
