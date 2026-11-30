"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      setHidden(y > 200 && y > last + 2);
      if (y < last - 2) setHidden(false);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
        className={`pad-x fixed inset-x-0 top-0 z-[120] flex h-[var(--nav-h)] items-center justify-between transition-[transform,background-color] duration-700 ease-[var(--ease-cine)] ${
          hidden && !open ? "-translate-y-full" : "translate-y-0"
        } ${scrolled && !open ? "bg-ink/70 backdrop-blur-md" : "bg-transparent"}`}
      >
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
