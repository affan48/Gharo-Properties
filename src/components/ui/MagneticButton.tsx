"use client";
import Link from "next/link";
import { useRef } from "react";
import { useFinePointer, useReducedMotion } from "@/lib/hooks";

type Props = {
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
  variant?: "gold" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  external?: boolean;
  type?: "button" | "submit";
  disabled?: boolean;
  ariaLabel?: string;
  arrow?: boolean;
};

const variants = {
  gold: "bg-gold text-ink hover:bg-bone",
  outline: "border border-bone/25 text-bone hover:border-gold hover:text-gold",
  ghost: "text-bone hover:text-gold",
};
const sizes = { sm: "h-10 px-5", md: "h-12 px-7", lg: "h-14 px-9" };

/** CTA with a restrained magnetic pull on fine pointers. */
export default function MagneticButton({
  href,
  onClick,
  children,
  variant = "gold",
  size = "md",
  className = "",
  external,
  type = "button",
  disabled,
  ariaLabel,
  arrow = true,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();

  const onMove = (e: React.PointerEvent) => {
    if (!fine || reduced || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.2;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
    ref.current.style.transform = `translate3d(${dx}px,${dy}px,0)`;
  };
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "translate3d(0,0,0)";
  };

  const cls = `t-label group relative inline-flex items-center justify-center gap-3 whitespace-nowrap rounded-full font-medium transition-[color,background-color,border-color] duration-500 ease-[var(--ease-cine)] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]}`;

  const inner = (
    <>
      <span className="relative">{children}</span>
      {arrow && (
        <span aria-hidden className="relative inline-block transition-transform duration-500 ease-[var(--ease-cine)] group-hover:translate-x-1">
          →
        </span>
      )}
    </>
  );

  return (
    <span
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`inline-flex transition-transform duration-700 ease-[var(--ease-cine)] ${className}`}
    >
      {href ? (
        external ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={cls} aria-label={ariaLabel} data-cursor="link">
            {inner}
          </a>
        ) : (
          <Link href={href} className={cls} aria-label={ariaLabel} data-cursor="link">
            {inner}
          </Link>
        )
      ) : (
        <button type={type} onClick={onClick} className={cls} disabled={disabled} aria-label={ariaLabel} data-cursor="link">
          {inner}
        </button>
      )}
    </span>
  );
}
