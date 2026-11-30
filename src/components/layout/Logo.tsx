/* eslint-disable @next/next/no-img-element -- admin-uploaded logos are arbitrary remote/SVG assets */

export function LogoMark({ className = "" }: { className?: string }) {
  // Original mark: a contour ring around a survey point, split by a horizon line.
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" fill="none">
      <circle cx="20" cy="20" r="18.5" stroke="currentColor" strokeOpacity="0.35" />
      <path d="M6 24c4-3.2 8.8-4.8 14-4.8S29.9 20.8 34 24" stroke="currentColor" strokeOpacity="0.6" />
      <path d="M9.5 29c3.2-2.2 6.7-3.3 10.5-3.3s7.3 1.1 10.5 3.3" stroke="currentColor" strokeOpacity="0.35" />
      <circle cx="20" cy="14.5" r="2.4" fill="var(--color-gold)" />
      <path d="M20 4v6.5" stroke="var(--color-gold)" />
    </svg>
  );
}

/** Brand lockup. Uses admin-uploaded logos when set (desktop + optional mobile variant). */
export default function Logo({ compact = false, name = "Gharo Properties", logoUrl = "", mobileLogoUrl = "" }: { compact?: boolean; name?: string; logoUrl?: string; mobileLogoUrl?: string }) {
  if (logoUrl) {
    return (
      <span className="inline-flex items-center">
        <img src={mobileLogoUrl || logoUrl} alt={name} className="h-8 w-auto sm:hidden" />
        <img src={logoUrl} alt={name} className="hidden h-9 w-auto sm:block" />
      </span>
    );
  }
  const [first, ...rest] = name.split(" ");
  return (
    <span className="inline-flex items-center gap-2.5 sm:gap-3">
      <LogoMark className="h-7 w-7 text-bone sm:h-8 sm:w-8" />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[14px] font-medium tracking-[-0.01em] sm:text-[15px]">{first}</span>
          {rest.length > 0 && <span className="t-label mt-1 !text-[8px] !tracking-[0.32em] text-mist sm:!text-[9px]">{rest.join(" ")}</span>}
        </span>
      )}
    </span>
  );
}
