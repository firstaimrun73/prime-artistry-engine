import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";
import { ADS_CONFIG } from "@/config/ads";

/**
 * Cleanup disallowed ad artifacts.
 * - Always strips AdSense, Multitag spam, popunders without allow flag.
 * - Allows Adsterra (bauval) + Monetag vignette/IPP only when data-motio-allowed="1"
 *   and the viewer is eligible (guest banners / free signed-in).
 */
function removeDisallowedAdScripts(opts: {
  stripAllowedBanners: boolean;
  allowMonetag: boolean;
}) {
  if (typeof document === "undefined") return;

  document
    .querySelectorAll(
      [
        'script[src*="pagead2.googlesyndication.com"]',
        'script[src*="adsbygoogle.js"]',
        'script[src*="googlesyndication"]',
        'iframe[src*="googlesyndication"]',
        'iframe[src*="doubleclick"]',
        "#adsense-loader",
        "ins.adsbygoogle",
      ].join(", "),
    )
    .forEach((el) => el.remove());

  document
    .querySelectorAll(
      [
        'script[src*="quge5.com"]',
        "#motio-multitag-314190",
        "#motio-multitag-sponsor",
        'script[data-zone="314190"]',
        'script[data-zone="305489"]',
        'script[src*="popunder"]',
        'script[src*="pop-under"]',
      ].join(", "),
    )
    .forEach((el) => el.remove());

  document
    .querySelectorAll(
      [
        'script[src*="n6wxm.com"]',
        'script[src*="nap5k.com"]',
        'script[src*="monetag"]',
        "#motio-monetag-vignette",
        "#motio-monetag-ipp",
        'script[src*="vignette"]',
      ].join(", "),
    )
    .forEach((el) => {
      if (!opts.allowMonetag || el.getAttribute("data-motio-allowed") !== "1") {
        el.remove();
      }
    });

  document
    .querySelectorAll(
      ['script[src*="bauval.org"]', 'iframe[src*="bauval.org"]', "[data-adsterra-banner]"].join(
        ", ",
      ),
    )
    .forEach((el) => {
      if (opts.stripAllowedBanners) {
        el.remove();
        return;
      }
      const tag = el.tagName.toLowerCase();
      if (tag === "script" && el.getAttribute("data-motio-allowed") !== "1") {
        el.remove();
      }
    });

  document.querySelectorAll('meta[name="monetag"]').forEach((el) => el.remove());

  try {
    const w = window as Window & { adsbygoogle?: unknown[] };
    if (w.adsbygoogle) w.adsbygoogle = [];
  } catch {
    /* noop */
  }
}

export function AdPolicyGate() {
  const { user, profile, loading } = useAuth();

  useEffect(() => {
    const admin = isAdminEmail(profile?.email);
    const isGuest = !loading && !user;
    const eligible =
      ADS_CONFIG.enabled &&
      !loading &&
      (isGuest ||
        (!!profile &&
          shouldShowAds({
            plan: profile.plan,
            email: profile.email,
            isAdmin: admin,
          })));

    const allowMonetag =
      eligible &&
      !!user &&
      !!profile &&
      (ADS_CONFIG.vignetteEnabled || ADS_CONFIG.pagePushEnabled);

    removeDisallowedAdScripts({
      stripAllowedBanners: !eligible,
      allowMonetag,
    });

    const observer = new MutationObserver(() => {
      removeDisallowedAdScripts({
        stripAllowedBanners: !eligible,
        allowMonetag,
      });
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [user, profile, loading]);

  return null;
}
