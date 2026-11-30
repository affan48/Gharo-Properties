import Link from "next/link";
import { ContourField } from "@/components/about/AboutSections";

export default function NotFound() {
  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden">
      <ContourField className="pointer-events-none absolute left-1/2 top-1/2 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 opacity-50" />
      <div className="pad-x relative">
        <p className="t-coord text-gold">404 · Off the map</p>
        <h1 className="t-hero mt-8">
          This parcel
          <br />
          <span className="text-bone/50">isn&apos;t surveyed.</span>
        </h1>
        <p className="mt-8 max-w-md text-mist">The page you were looking for doesn&apos;t exist or has moved.</p>
        <div className="mt-10 flex gap-6">
          <Link href="/" className="t-label text-bone underline-offset-4 hover:text-gold hover:underline">
            Return home →
          </Link>
          <Link href="/map" className="t-label text-mist underline-offset-4 hover:text-gold hover:underline">
            Open the map
          </Link>
        </div>
      </div>
    </section>
  );
}
