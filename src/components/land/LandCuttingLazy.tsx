"use client";
import dynamic from "next/dynamic";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import MountWhenNear from "@/components/ui/MountWhenNear";
import type { ComponentProps } from "react";
import type LandCuttingExplorer from "./LandCuttingExplorer";

const Explorer = dynamic(() => import("./LandCuttingExplorer"), {
  ssr: false,
  loading: () => <div className="h-[60svh] w-full animate-pulse border hairline bg-ink-2" aria-label="Loading land cutting explorer" />,
});

export default function LandCuttingLazy(props: ComponentProps<typeof LandCuttingExplorer>) {
  return (
    <ErrorBoundary label="land-explorer" fallback={<p className="border hairline p-8 text-sm text-mist">The land explorer could not be displayed on this device.</p>}>
      <MountWhenNear className="relative" margin="600px" placeholder={<div className="w-full animate-pulse border hairline bg-ink-2" style={{ height: props.height ?? "min(82svh, 820px)" }} />}>
        <Explorer {...props} />
      </MountWhenNear>
    </ErrorBoundary>
  );
}
