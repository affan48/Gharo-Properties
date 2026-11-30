"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Legal links row; marks the current page for assistive technology and visually. */
export default function FooterLegal({ links }: { links: { label: string; href: string }[] }) {
  const path = usePathname();
  if (!links.length) return null;
  return (
    <nav aria-label="Legal">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-6">
        {links.map((l) => {
          const current = path === l.href;
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-10 items-center underline-offset-4 outline-none transition-colors hover:text-bone hover:underline focus-visible:text-bone focus-visible:underline ${current ? "text-bone" : "text-mist"}`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
