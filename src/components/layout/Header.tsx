"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { AnimatePresence, motion } from "motion/react";
import { useSiteData } from "./SiteData";
import Logo from "./Logo";
import MenuOverlay from "./MenuOverlay";
import MagneticButton from "@/components/ui/MagneticButton";
import { useLenis } from "./SmoothScroll";

export default function Header() {
  const pathname = usePathname();
  const lenis = useLenis();
  const { nav: items, settings } = useSiteData();
  const nav = items.map((n, i) => ({ ...n, n: String(i + 1).padStart(2, "0") }));
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const current =
    nav.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href))) ?? nav[0] ?? { n: "01", label: "Home", href: "/" };

  // Close menu on route change
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  // Stable show/hide: decisions use the distance travelled in one direction (hysteresis), evaluated at most
  // once per animation frame, and ignore scroll jumps caused by layout (mobile address-bar resizes,
  // ScrollTrigger pin refreshes). State only changes when the outcome actually changes.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    const HIDE_AFTER = 72; // px of continuous downward travel before hiding
    const SHOW_AFTER = 28; // px of continuous upward travel before showing
    const TOP_ZONE = 140; // always visible near the top
    const SOLID_ON = 48; // background on/off thresholds (hysteresis)
    const SOLID_OFF = 16;
    let last = window.scrollY;
    let travel = 0; // signed distance since the last direction change
    let isHidden = false;
    let isSolid = false;
    let suppressUntil = 0;
    const evaluate = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const dy = y - last;
      last = y;
      if (isSolid ? y < SOLID_OFF : y > SOLID_ON) {
        isSolid = !isSolid;
        setScrolled(isSolid);
      }
      if (performance.now() < suppressUntil || openRef.current) return;
      if (dy === 0) return;
      travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
      let next = isHidden;
      if (y < TOP_ZONE) next = false;
      else if (travel > HIDE_AFTER) next = true;
      else if (travel < -SHOW_AFTER) next = false;
      if (next !== isHidden) {
        isHidden = next;
        setHidden(next);
      }
    };
    let frame = requestAnimationFrame(evaluate); // initial state, asynchronously
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(evaluate);
    };
    const suppress = () => {
      suppressUntil = performance.now() + 350;
      last = window.scrollY;
      travel = 0;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", suppress, { passive: true });
    window.visualViewport?.addEventListener("resize", suppress, { passive: true });
    ScrollTrigger.addEventListener("refreshInit", suppress);
    ScrollTrigger.addEventListener("refresh", suppress);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", suppress);
      window.visualViewport?.removeEventListener("resize", suppress);
      ScrollTrigger.removeEventListener("refreshInit", suppress);
      ScrollTrigger.removeEventListener("refresh", suppress);
    };
  }, []);
  // a route change always reveals the header
  const [lastHidePath, setLastHidePath] = useState(pathname);
  if (lastHidePath !== pathname) {
    setLastHidePath(pathname);
    setHidden(false);
  }

  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lenis]);

  return (
    <>
      <header
        data-site-header
        data-hidden={hidden && !open ? "true" : "false"}
        className={`pad-x fixed inset-x-0 top-0 z-[120] flex h-[calc(var(--nav-h)+env(safe-area-inset-top))] items-center justify-between pt-[env(safe-area-inset-top)] transition-transform duration-500 ease-[var(--ease-cine)] will-change-transform [contain:layout_style] ${
          hidden && !open ? "-translate-y-full" : "translate-y-0"
        }`}
      >
        {/* Background layer is always mounted and only fades, so the blur never "pops" in or out. */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-0 -z-0 bg-ink/70 backdrop-blur-md transition-opacity duration-500 ease-[var(--ease-cine)] ${scrolled && !open ? "opacity-100" : "opacity-0"}`}
        />
        <Link href="/" aria-label="Gharo Properties — Home" className="relative z-10" data-cursor="link">
          <Logo name={settings.brand.name} logoUrl={settings.brand.logoUrl} mobileLogoUrl={settings.brand.mobileLogoUrl} />
        </Link>

        <div className={`t-label pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-3 text-mist ${settings.header.showCurrentPage ? "md:flex" : ""}`} aria-hidden>
          <span className="text-gold">{current.n}</span>
          <span className="h-px w-8 bg-line" />
          <AnimatePresence mode="wait">
            <motion.span
              key={current.label}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {current.label}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="relative z-10 flex items-center gap-2 sm:gap-4">
          <div className="hidden sm:block">
            <MagneticButton href={settings.header.ctaHref} variant="outline" size="sm">
              {settings.header.ctaLabel}
            </MagneticButton>
          </div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="group flex h-11 items-center gap-3 px-2"
            data-cursor="link"
          >
            <span className="t-label hidden text-bone sm:inline">{open ? "Close" : "Menu"}</span>
            <span className="relative block h-3 w-7">
              <span
                className={`absolute left-0 h-px w-full bg-bone transition-all duration-500 ease-[var(--ease-cine)] ${
                  open ? "top-1/2 rotate-45" : "top-0 group-hover:w-[70%]"
                }`}
              />
              <span
                className={`absolute bottom-0 left-0 h-px w-full bg-bone transition-all duration-500 ease-[var(--ease-cine)] ${
                  open ? "bottom-1/2 -rotate-45" : ""
                }`}
              />
            </span>
          </button>
        </div>
      </header>
      <MenuOverlay open={open} onClose={() => setOpen(false)} currentHref={current.href} items={nav} />
    </>
  );
}
