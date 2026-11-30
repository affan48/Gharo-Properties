"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

let firstLoad = true;

/**
 * Page transition overlay: on client-side route changes a navy panel with a gold horizon line
 * wipes away to reveal the new page. Skipped on the initial load (SSR content paints immediately)
 * and enter-only, so navigation is never blocked.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [show] = useState(() => !firstLoad);
  useEffect(() => {
    firstLoad = false;
  }, []);
  return (
    <>
      {show && !reduced && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[160] bg-ink-2"
          initial={{ clipPath: "inset(0 0 0% 0)" }}
          animate={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 1.05, ease: [0.76, 0, 0.24, 1], delay: 0.05 }}
        >
          <motion.span
            className="absolute inset-x-0 top-1/2 h-px origin-left bg-gold/70"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
        </motion.div>
      )}
      {children}
    </>
  );
}
