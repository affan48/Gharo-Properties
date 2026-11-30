import Link from "next/link";
import type { NavItem, SiteSettings } from "@/lib/content/schema";
import Logo from "./Logo";

const IMAGE_CREDIT = "Imagery: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0";
const tel = (p: string) => `tel:${p.replace(/[^+0-9]/g, "")}`;

export default function Footer({ settings, nav }: { settings: SiteSettings; nav: NavItem[] }) {
  const { brand, contact, footer, social } = settings;
  const year = new Date().getFullYear();
  const wa = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent("Hello Gharo Properties, I would like to enquire about")}`;
  return (
    <footer className="relative border-t hairline bg-ink">
      <div className="pad-x grid grid-cols-12 gap-x-6 gap-y-12 py-16 md:py-24">
        <div className="col-span-12 md:col-span-5">
          <Logo name={brand.name} logoUrl={brand.logoAltUrl || brand.logoUrl} />
          <p className="t-sub mt-10 max-w-md text-bone/90">{brand.tagline}</p>
          <p className="mt-6 max-w-sm text-sm text-mist">{footer.description || brand.description}</p>
        </div>
        <nav className="col-span-6 md:col-span-2 md:col-start-7" aria-label="Footer">
          <p className="t-label mb-5 text-gold">Index</p>
          <ul className="space-y-2">
            {nav.map((n, i) => (
              <li key={n.id || n.href}>
                <Link href={n.href} className="group inline-flex gap-3 text-bone/80 hover:text-bone" data-cursor="link">
                  <span className="t-coord pt-1 text-mist">{String(i + 1).padStart(2, "0")}</span>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {footer.columns.map((col) => (
          <nav key={col.title} className="col-span-6 md:col-span-2" aria-label={col.title}>
            <p className="t-label mb-5 text-gold">{col.title}</p>
            <ul className="space-y-2 text-bone/80">
              {col.links.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="hover:text-bone">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="col-span-12 sm:col-span-6 md:col-span-3">
          <p className="t-label mb-5 text-gold">Contact</p>
          <ul className="space-y-2 text-bone/80">
            <li>
              <a href={tel(contact.phone)} className="hover:text-bone">
                {contact.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${contact.email}`} className="break-all hover:text-bone">
                {contact.email}
              </a>
            </li>
            <li>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-bone">
                WhatsApp
              </a>
            </li>
            <li className="text-sm text-mist">{contact.address}</li>
          </ul>
          {social.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-4 text-sm">
              {social.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-mist hover:text-gold">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {contact.isPlaceholder && <p className="t-coord mt-4 text-mist/60">Placeholder contact details.</p>}
        </div>
      </div>
      <div className="pad-x flex flex-col gap-3 border-t hairline py-6 text-[11px] text-mist md:flex-row md:items-center md:justify-between">
        <p>{footer.copyright.replace("{year}", String(year))}</p>
        <p className="max-w-3xl md:text-right">
          Listings marked “Demonstration” are illustrative. Map data © OpenStreetMap contributors (ODbL). {IMAGE_CREDIT}. Elevation: AWS Terrain Tiles (SRTM,
          GMTED, ETOPO1).{" "}
          <Link href="/map#sources" className="underline underline-offset-2 hover:text-bone">
            Sources
          </Link>
        </p>
      </div>
    </footer>
  );
}
