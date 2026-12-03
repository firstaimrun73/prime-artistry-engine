/**
 * Server-only visitor country for soft UA suggest banner.
 * Uses existing campaign geo helpers (Vercel / Cloudflare headers only).
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { countryFromHeaders } from "@/lib/campaign/geo";

export const getVisitorCountry = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const req = getRequest();
    const geo = countryFromHeaders(req.headers);
    return { country: geo.country, source: geo.source };
  } catch {
    return { country: null as string | null, source: "unknown" as const };
  }
});
