import { createFileRoute } from "@tanstack/react-router";

/**
 * Secure cron: purge expired UA guest restore sessions (files first, then rows).
 * Auth: Authorization: Bearer $CRON_SECRET  (or x-cron-secret)
 * Schedule: every 6 hours — see vercel.json
 */
export const Route = createFileRoute("/api/cron/ua-restore-cleanup")({
  server: {
    handlers: {
      GET: async ({ request }) => handle(request),
      POST: async ({ request }) => handle(request),
    },
  },
});

async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return new Response(JSON.stringify({ error: "CRON_SECRET not configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  const auth = request.headers.get("authorization") || "";
  const headerSecret = request.headers.get("x-cron-secret") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : headerSecret;
  if (!token || token !== secret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { cleanupExpiredUaSessions } = await import(
      "@/lib/ua-restore/ua-session-cleanup.server"
    );
    const summary = await cleanupExpiredUaSessions(supabaseAdmin as never);
    return new Response(JSON.stringify({ ok: true, ...summary, at: new Date().toISOString() }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[cron/ua-restore-cleanup]", e);
    return new Response(
      JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
