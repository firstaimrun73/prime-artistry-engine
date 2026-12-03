/**
 * Server visitor country for soft UA suggest banner.
 * Uses Vercel / Cloudflare geo headers when the request context is available.
 */
import { createServerFn } from "@tanstack/react-start";
import { countryFromHeaders } from "@/lib/campaign/geo";

async function readRequestHeaders(): Promise<Headers | null> {
  try {
    const mod = await import("@tanstack/react-start/server");
    const getRequest =
      (mod as { getRequest?: () => Request }).getRequest ??
      (mod as { getWebRequest?: () => Request }).getWebRequest;
    if (typeof getRequest === "function") {
      const req = getRequest();
      if (req?.headers) return req.headers;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const getVisitorCountry = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const headers = await readRequestHeaders();
    if (!headers) return { country: null as string | null, source: "unknown" as const };
    const geo = countryFromHeaders(headers);
    return { country: geo.country, source: geo.source };
  } catch {
    return { country: null as string | null, source: "unknown" as const };
  }
});
