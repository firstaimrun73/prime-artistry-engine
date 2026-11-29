/**
 * Optional Monetag vignette / in-page push for free signed-in users only.
 * - Never loads for paid or admin.
 * - Never on auth, checkout, editor, pricing routes.
 * - Frequency-capped via localStorage.
 * - Uses existing zone IDs from ads.ts only.
 */
import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";
import {
  ADS_CONFIG,
  isAdRouteAllowed,
  MONETAG_VIGNETTE_ZONE,
  MONETAG_VIGNETTE_SCRIPT_SRC,
  MONETAG_IPP_ZONE,
  MONETAG_IPP_SCRIPT_SRC,
} from "@/config/ads";

const VIGNETTE_KEY = "motio-monetag-vignette-last";
const IPP_KEY = "motio-monetag-ipp-last";
/** Min hours between vignette script injections. */
const VIGNETTE_COOLDOWN_H = 6;
const IPP_COOLDOWN_H = 12;

function cooledDown(key: string, hours: number): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return true;
    const t = Number(raw);
    if (!Number.isFinite(t)) return true;
    return Date.now() - t > hours * 3600_000;
  } catch {
    return true;
  }
}

function mark(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* ignore */
  }
}

function injectScript(id: string, src: string, attrs: Record<string, string>) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.src = src;
  s.async = true;
  s.setAttribute("data-cfasync", "false");
  s.setAttribute("data-motio-allowed", "1");
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  document.head.appendChild(s);
}

export function MonetagFreeLoader() {
  const { user, profile, loading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!ADS_CONFIG.enabled) return;
    if (!user || !profile) return; // guests: banners only, no vignette/IPP
    const admin = isAdminEmail(profile.email);
    if (
      !shouldShowAds({
        plan: profile.plan,
        email: profile.email,
        isAdmin: admin,
      })
    ) {
      return;
    }
    if (!isAdRouteAllowed(pathname)) return;

    if (ADS_CONFIG.vignetteEnabled && cooledDown(VIGNETTE_KEY, VIGNETTE_COOLDOWN_H)) {
      injectScript("motio-monetag-vignette", MONETAG_VIGNETTE_SCRIPT_SRC, {
        "data-zone": MONETAG_VIGNETTE_ZONE,
      });
      mark(VIGNETTE_KEY);
    }

    if (ADS_CONFIG.pagePushEnabled && cooledDown(IPP_KEY, IPP_COOLDOWN_H)) {
      injectScript("motio-monetag-ipp", MONETAG_IPP_SCRIPT_SRC, {
        "data-zone": MONETAG_IPP_ZONE,
      });
      mark(IPP_KEY);
    }
  }, [user, profile, loading, pathname]);

  return null;
}
