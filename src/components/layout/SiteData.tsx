"use client";
import { createContext, useContext } from "react";
import type { Chapter, NavItem, SiteSettings } from "@/lib/content/schema";
import type { GeoLocation } from "@/data/types";

export interface SiteData {
  settings: SiteSettings;
  nav: NavItem[];
  locations: GeoLocation[];
  chapters: Chapter[];
}

const Ctx = createContext<SiteData | null>(null);

export function SiteDataProvider({ value, children }: { value: SiteData; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSiteData(): SiteData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSiteData must be used inside <SiteDataProvider>");
  return v;
}

/** Primary (focus) location — Gharo by default, configurable in Admin → Map & Locations. */
export function usePrimaryLocation() {
  const { locations, settings } = useSiteData();
  return locations.find((l) => l.id === settings.map.primaryLocationId) ?? locations.find((l) => l.isBrand) ?? locations[0];
}

export function whatsappHref(settings: SiteSettings, text = "Hello Gharo Properties, I would like to enquire about") {
  return `https://wa.me/${settings.contact.whatsapp}?text=${encodeURIComponent(text)}`;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, "")}`;

/** Multiplier for pinned/scroll-storytelling distances (Admin → Animation Settings). */
export function usePinnedScale(mobile: boolean) {
  const { settings } = useSiteData();
  return mobile ? settings.animation.mobilePinnedScale : settings.animation.desktopPinnedScale;
}
