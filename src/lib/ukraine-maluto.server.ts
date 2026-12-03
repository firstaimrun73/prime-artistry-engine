/**
 * Server-only Ukraine Maluto security helpers.
 * - Strict geo check (Cloudflare / Vercel headers)
 * - Basic VPN / proxy / datacenter signals (reject when detected)
 * - IP limit key + in-memory fallback store (replace with Redis/KV in production)
 *
 * Never trust client-side country claims alone.
 */

import type { UkraineMalutoLimit } from "./ukraine-maluto";
import { UKRAINE_COUNTRY_CODE, ukraineLimitKey } from "./ukraine-maluto";

/** In-memory store for limits — replace with durable KV/Redis before heavy traffic. */
const limitStore = new Map<string, UkraineMalutoLimit>();

export type UkraineGeoResult = {
  isUkraine: boolean;
  country: string;
  ip: string;
  blockedReason: string | null;
};

function header(headers: Headers, name: string): string {
  return (headers.get(name) || headers.get(name.toLowerCase()) || "").trim();
}

/**
 * Extract client IP and country from request headers.
 * Prefer Cloudflare, then Vercel, then generic.
 */
export function resolveUkraineGeo(headers: Headers): UkraineGeoResult {
  const country = (
    header(headers, "cf-ipcountry") ||
    header(headers, "x-vercel-ip-country") ||
    header(headers, "x-country-code") ||
    ""
  ).toUpperCase();

  const ip =
    header(headers, "cf-connecting-ip") ||
    header(headers, "x-real-ip") ||
    header(headers, "x-forwarded-for").split(",")[0]?.trim() ||
    "0.0.0.0";

  // Basic VPN / proxy / tor / datacenter signals from Cloudflare
  const cfBot = header(headers, "cf-bot-score"); // low = more bot-like
  const cfThreat = header(headers, "cf-threat-score");
  const cfVisitor = header(headers, "cf-visitor");
  const isTor = header(headers, "cf-ipcountry") === "T1"; // Cloudflare Tor country
  const asnOrg = header(headers, "x-vercel-ip-as-org") || header(headers, "cf-as-org") || "";

  let blockedReason: string | null = null;

  if (isTor) {
    blockedReason = "tor";
  } else if (/vpn|proxy|hosting|datacenter|cloud|server/i.test(asnOrg)) {
    blockedReason = "vpn_or_datacenter";
  } else if (cfThreat && Number(cfThreat) >= 30) {
    blockedReason = "threat_score";
  }

  const isUkraine = country === UKRAINE_COUNTRY_CODE && !blockedReason;

  return {
    isUkraine,
    country: country || "XX",
    ip,
    blockedReason,
  };
}

export function getUkraineLimit(ip: string): UkraineMalutoLimit | null {
  const key = ukraineLimitKey(ip);
  return limitStore.get(key) ?? null;
}

export function setUkraineLimit(ip: string, limit: UkraineMalutoLimit): void {
  limitStore.set(ukraineLimitKey(ip), limit);
}

export function grantUkraineLimit(ip: string, gens: number): UkraineMalutoLimit {
  const now = Date.now();
  const existing = getUkraineLimit(ip);
  const remaining = (existing?.remaining ?? 0) + gens;
  const limit: UkraineMalutoLimit = {
    remaining,
    purchasedAt: now,
    expiresAt: now + 30 * 24 * 60 * 60 * 1000,
    packGens: gens,
  };
  setUkraineLimit(ip, limit);
  return limit;
}

export function consumeUkraineLimit(ip: string): { ok: boolean; remaining: number } {
  const current = getUkraineLimit(ip);
  if (!current || current.remaining <= 0) {
    return { ok: false, remaining: 0 };
  }
  const next = { ...current, remaining: current.remaining - 1 };
  setUkraineLimit(ip, next);
  return { ok: true, remaining: next.remaining };
}

export function assertUkraineAccess(headers: Headers): {
  geo: UkraineGeoResult;
  limit: UkraineMalutoLimit | null;
} {
  const geo = resolveUkraineGeo(headers);
  if (!geo.isUkraine) {
    throw new Error(
      geo.blockedReason
        ? `Access blocked (${geo.blockedReason}). VPN/proxy/Tor not allowed.`
        : "Maluto pay-per-generation is only available in Ukraine.",
    );
  }
  const limit = getUkraineLimit(geo.ip);
  return { geo, limit };
}
