"use client";
import dynamic from "next/dynamic";

const Loading = () => <div className="h-full w-full animate-pulse bg-ink-2" />;
export const InteractiveMapLazy = dynamic(() => import("./InteractiveMap"), { ssr: false, loading: Loading });
export const PropertyMapLazy = dynamic(() => import("./PropertyMap"), { ssr: false, loading: Loading });
export const ListingsMapLazy = dynamic(() => import("./ListingsMap"), { ssr: false, loading: Loading });
