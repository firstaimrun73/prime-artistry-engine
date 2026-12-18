/**
 * GET /api/ps/status?token=PS-XXXXXXXX — status + due only.
 */
import { createAPIFileRoute } from "@tanstack/react-start/api";

export const APIRoute = createAPIFileRoute("/api/ps/status")({
  GET: async ({ request }) => {
    try {
      const url = new URL(request.url);
      const token = String(url.searchParams.get("token") || "").trim();
      if (!token) return Response.json({ error: "token required" }, { status: 400 });

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await (supabaseAdmin as any)
        .from("ps_requests")
        .select("token, status, due_at, price_usd")
        .eq("token", token)
        .maybeSingle();

      if (error || !data) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }
      return Response.json({
        token: data.token,
        status: data.status,
        due_at: data.due_at,
        price_usd: data.price_usd,
      });
    } catch (e: any) {
      return Response.json({ error: e?.message || "Server error" }, { status: 500 });
    }
  },
});
