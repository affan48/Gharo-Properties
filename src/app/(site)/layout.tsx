import { draftMode } from "next/headers";
import SmoothScroll from "@/components/layout/SmoothScroll";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import Preloader from "@/components/layout/Preloader";
import Cursor from "@/components/layout/Cursor";
import { SiteDataProvider } from "@/components/layout/SiteData";
import { getChapters, getLocations, getNavigation, getServices, getSettings } from "@/lib/content";
import { getLegalLinks } from "@/lib/content/pages";
import { organizationJsonLd } from "@/lib/seo";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, nav, locations, chapters, draft, services, legal] = await Promise.all([getSettings(), getNavigation(), getLocations(), getChapters(), draftMode(), getServices(), getLegalLinks()]);
  return (
    <SiteDataProvider value={{ settings, nav, locations, chapters }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd(settings)) }} />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:bg-gold focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      {draft.isEnabled && (
        <div className="fixed inset-x-0 bottom-0 z-[500] flex items-center justify-center gap-4 bg-gold px-4 py-2 text-xs text-ink">
          <strong>Draft preview</strong> — unpublished changes are visible only to you.
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- route handler: needs a full navigation to clear the draft cookie */}
          <a href="/api/preview/exit" className="underline">
            Exit preview
          </a>
        </div>
      )}
      <SmoothScroll>
        {settings.animation.preloader && <Preloader style={settings.animation.preloaderStyle} />}
        <Header />
        <main id="main">{children}</main>
        <Footer settings={settings} nav={nav} services={services.map((s) => ({ slug: s.slug, title: s.title }))} legal={legal} />
        {settings.animation.cursor && <Cursor />}
      </SmoothScroll>
    </SiteDataProvider>
  );
}
