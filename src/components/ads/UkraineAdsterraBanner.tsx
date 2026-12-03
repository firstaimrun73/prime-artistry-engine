/**
 * Adsterra banner that shows ONLY for Ukraine Maluto flow.
 * Completely separate from global AdPolicyGate / shouldShowAds.
 * Other countries are never affected by this component.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ADSTERRA_BANNERS, type AdsterraBannerSize } from "@/config/ads";
import { isUkraineVisitor } from "@/lib/ukraine-maluto";

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: string;
      height: number;
      width: number;
      params: Record<string, unknown>;
    };
  }
}

export function UkraineAdsterraBanner({
  size = "rect300x250",
  className = "",
}: {
  size?: AdsterraBannerSize;
  className?: string;
}) {
  const unit = ADSTERRA_BANNERS[size];
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const [isUa, setIsUa] = useState(false);

  useEffect(() => {
    // Client-side country check via Cloudflare / Vercel headers is not directly available.
    // We rely on a server-provided meta or a lightweight endpoint later.
    // For now we use a soft client signal; server will enforce real geo.
    const country =
      (document.querySelector('meta[name="cf-ipcountry"]') as HTMLMetaElement)?.content ||
      (window as any).__UA_COUNTRY__ ||
      "";
    setIsUa(country.toUpperCase() === "UA" || isUkraineVisitor({ "cf-ipcountry": country }));
  }, []);

  useEffect(() => {
    if (!isUa || !containerRef.current) return;
    const el = containerRef.current;
    if (el.dataset.loaded === "1") return;

    el.innerHTML = "";

    window.atOptions = {
      key: unit.key,
      format: "iframe",
      height: unit.height,
      width: unit.width,
      params: {},
    };

    const s = document.createElement("script");
    s.src = unit.src;
    s.async = true;
    s.setAttribute("data-cfasync", "false");
    s.setAttribute("data-motio-ukraine-only", "1");
    s.setAttribute("data-adsterra-key", unit.key);
    s.id = `ua-maluto-adsterra-${unit.key}-${uid}`;
    el.appendChild(s);
    el.dataset.loaded = "1";
  }, [isUa, unit.key, unit.height, unit.width, unit.src, uid]);

  if (!isUa) return null;

  return (
    <div
      className={`flex w-full justify-center overflow-hidden ${className}`}
      data-ad-network="adsterra"
      data-ad-ukraine-only="true"
      data-ad-size={size}
      role="complementary"
      aria-label="Sponsored"
    >
      <div
        ref={containerRef}
        className="mx-auto max-w-full"
        style={{ minHeight: unit.height, minWidth: Math.min(unit.width, 320) }}
      />
    </div>
  );
}
