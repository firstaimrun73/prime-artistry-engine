import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";
import { ADS_CONFIG } from "@/config/ads";

/**
 * Cleanup disallowed ad artifacts.
 * - Always strips AdSense, Multitag, Vignette, In-Page Push, popups.
 * - Allows Adsterra (bauval) banners only for free signed-in users.
 *   Scripts must be marked data-motio-allowed="1"; generated iframes are kept while eligible.
 */
function removeDisallowedAdScripts(stripAllowedBanners: boolean) {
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

  // Multitag + vignette + in-page push — always remove
  document
    .querySelectorAll(
      [
        'script[src*="quge5.com"]',
        "#motio-multitag-314190",
        "#motio-multitag-sponsor",
        'script[data-zone="314190"]',
        'script[data-zone="305489"]',
        'script[src*="n6wxm.com"]',
        'script[src*="nap5k.com"]',
        'script[src*="monetag"]',
        "#motio-monetag-vignette",
        "#motio-monetag-ipp",
        'script[src*="vignette"]',
        'script[src*="popunder"]',
        'script[src*="pop-under"]',
      ].join(", "),
    )
    .forEach((el) => el.remove());

  // Adsterra: when user is NOT eligible, remove everything.
  // When eligible, keep scripts with data-motio-allowed="1" and keep bauval iframes
  // (provider injects iframes without our attribute — do not strip them while eligible).
  document
    .querySelectorAll(
      ['script[src*="bauval.org"]', 'iframe[src*="bauval.org"]', "[data-adsterra-banner]"].join(
        ", ",
      ),
    )
    .forEach((el) => {
      if (stripAllowedBanners) {
        el.remove();
        return;
      }
      const tag = el.tagName.toLowerCase();
      if (tag === "script" && el.getAttribute("data-motio-allowed") !== "1") {
        el.remove();
      }
      // iframe / container: keep while eligible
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
    const eligible =
      ADS_CONFIG.enabled &&
      !loading &&
      !!user &&
      !!profile &&
      shouldShowAds({
        plan: profile.plan,
        email: profile.email,
        isAdmin: admin,
      });

    const stripAllowed = !eligible;
    removeDisallowedAdScripts(stripAllowed);

    const observer = new MutationObserver(() => {
      removeDisallowedAdScripts(stripAllowed);
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [user, profile, loading]);

  return null;
}
