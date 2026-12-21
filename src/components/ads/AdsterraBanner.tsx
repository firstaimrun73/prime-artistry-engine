/**
 * Adsterra iframe banner — verified publisher keys only.
 * Only reserves layout space after the ad unit has actually loaded.
 * Empty / failed loads collapse so the Studio layout stays full-width.
 */
import { useEffect, useId, useRef, useState } from "react";
import {
  ADSTERRA_BANNERS,
  ADS_CONFIG,
  type AdsterraBannerSize,
  isAdRouteAllowed,
} from "@/config/ads";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";
import { cn } from "@/lib/utils";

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

function looksLikeAdContent(el: HTMLElement): boolean {
  if (el.querySelector("iframe")) return true;
  const kids = el.querySelectorAll("iframe, ins, [id*='container'], [class*='ads']");
  if (kids.length > 0) return true;
  return el.childElementCount > 1;
}

export function AdsterraBanner({
  size,
  placement = "banner",
  className = "",
}: {
  size: AdsterraBannerSize;
  placement?: string;
  className?: string;
}) {
  const unit = ADSTERRA_BANNERS[size];
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const { user, profile, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [adLoaded, setAdLoaded] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  const admin = isAdminEmail(profile?.email);
  const isGuest = !loading && !user;
  const eligible =
    ADS_CONFIG.enabled &&
    !loading &&
    isAdRouteAllowed(pathname) &&
    (isGuest ||
      (!!profile &&
        shouldShowAds({
          plan: profile.plan,
          email: profile.email,
          isAdmin: admin,
        })));

  useEffect(() => {
    if (!eligible) {
      setAdLoaded(false);
      setGaveUp(false);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    if (el.dataset.loaded === "1") {
      if (looksLikeAdContent(el)) setAdLoaded(true);
      return;
    }

    el.innerHTML = "";
    setAdLoaded(false);
    setGaveUp(false);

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
    s.setAttribute("data-motio-allowed", "1");
    s.setAttribute("data-adsterra-key", unit.key);
    s.id = `motio-adsterra-${unit.key}-${uid}`;
    el.appendChild(s);
    el.dataset.loaded = "1";

    const mark = () => {
      if (looksLikeAdContent(el)) setAdLoaded(true);
    };

    const mo = new MutationObserver(mark);
    mo.observe(el, { childList: true, subtree: true, attributes: true });
    const poll = window.setInterval(mark, 600);
    const fail = window.setTimeout(() => {
      if (!looksLikeAdContent(el)) setGaveUp(true);
    }, 10000);

    return () => {
      mo.disconnect();
      window.clearInterval(poll);
      window.clearTimeout(fail);
    };
  }, [eligible, unit.key, unit.height, unit.width, unit.src, uid]);

  if (!eligible || gaveUp) return null;

  return (
    <div
      className={cn(
        "relative flex w-full justify-center overflow-hidden transition-[opacity,height,margin] duration-300 ease-out",
        adLoaded ? "opacity-100" : "pointer-events-none h-0 opacity-0",
        className,
      )}
      data-ad-placement={placement}
      data-ad-network="adsterra"
      data-ad-size={size}
      data-ad-loaded={adLoaded ? "1" : "0"}
      role="complementary"
      aria-label="Advertisement"
      aria-hidden={!adLoaded}
    >
      <div
        className={cn(
          "relative mx-auto w-full max-w-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] shadow-lg backdrop-blur-xl",
          !adLoaded && "border-transparent bg-transparent shadow-none",
        )}
      >
        {adLoaded && (
          <div className="pointer-events-none absolute left-1.5 top-1.5 z-10 select-none">
            <span className="inline-flex items-center rounded-md border border-white/15 bg-black/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/80 backdrop-blur-md">
              Ad
            </span>
          </div>
        )}
        <div
          ref={containerRef}
          className={cn("mx-auto max-w-full", adLoaded && "pt-5")}
          style={
            adLoaded
              ? { minHeight: unit.height, minWidth: Math.min(unit.width, 320) }
              : { minHeight: 0, width: 1, height: 1, overflow: "hidden", position: "absolute", left: -9999 }
          }
        />
      </div>
    </div>
  );
}

/** Auto mobile 320×50 / desktop 728×90 */
export function AdsterraResponsiveBanner({
  placement = "responsive",
  className = "",
}: {
  placement?: string;
  className?: string;
}) {
  return (
    <>
      <div className="block md:hidden">
        <AdsterraBanner size="mobile320x50" placement={`${placement}-m`} className={className} />
      </div>
      <div className="hidden md:block">
        <AdsterraBanner size="desktop728x90" placement={`${placement}-d`} className={className} />
      </div>
    </>
  );
}
