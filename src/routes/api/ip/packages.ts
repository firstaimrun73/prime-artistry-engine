/**
 * GET /api/ip/packages — public package list from ip_packages
 */
import { createAPIFileRoute } from "@tanstack/react-start/api";

const FALLBACK = [
  { id: "starter", slug: "starter", label: "Starter", price_usd: 20, prompt_count: 1, popular: false },
  { id: "pro", slug: "pro", label: "Pro", price_usd: 59, prompt_count: 10, popular: true },
  { id: "master", slug: "master", label: "Master", price_usd: 149, prompt_count: 35, popular: false },
];

export const APIRoute = createAPIFileRoute("/api/ip/packages")({
  GET: async () => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await (supabaseAdmin as any)
        .from("ip_packages")
        .select("id, slug, label, price_usd, prompt_count, popular")
        .order("price_usd", { ascending: true });
      if (error || !data?.length) {
        return Response.json({ packages: FALLBACK });
      }
      return Response.json({ packages: data });
    } catch {
      return Response.json({ packages: FALLBACK });
    }
  },
});
