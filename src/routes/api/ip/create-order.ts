/**
 * POST /api/ip/create-order
 * Recomputes price from ip_packages, inserts ip_orders, optional PayPal order.
 */
import { createAPIFileRoute } from "@tanstack/react-start/api";

function token(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "IP-";
  for (let i = 0; i < 8; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

const FALLBACK: Record<string, number> = { starter: 20, pro: 59, master: 149 };

export const APIRoute = createAPIFileRoute("/api/ip/create-order")({
  POST: async ({ request }) => {
    try {
      const body = await request.json().catch(() => ({}));
      const packageId = String(body.packageId || body.packageSlug || "pro").trim();
      const packageSlug = String(body.packageSlug || packageId).toLowerCase();
      const goal = String(body.goal || "").trim().slice(0, 4000);
      const targetAi = String(body.targetAi || "Other").trim().slice(0, 40);
      const brief = body.brief && typeof body.brief === "object" ? body.brief : {};
      const contactName = String(body.contactName || "").trim().slice(0, 120);
      const contactEmail = String(body.contactEmail || "").trim().slice(0, 200);
      const contactPhone = String(body.contactPhone || "").trim().slice(0, 40);

      if (!goal) return Response.json({ error: "Goal is required" }, { status: 400 });

      let userId: string | null = null;
      const auth = request.headers.get("authorization") || "";
      if (auth.startsWith("Bearer ")) {
        try {
          const { createClient } = await import("@supabase/supabase-js");
          const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
            global: { headers: { Authorization: auth } },
          });
          const { data } = await sb.auth.getUser();
          userId = data.user?.id ?? null;
        } catch {
          /* guest */
        }
      }

      if (!userId && !contactEmail && !contactPhone) {
        return Response.json({ error: "Login or provide email/phone" }, { status: 400 });
      }
      if (!userId && !contactName) {
        return Response.json({ error: "Name required" }, { status: 400 });
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      let priceUsd = FALLBACK[packageSlug] ?? 59;
      let resolvedPackageId: string | null = null;
      try {
        const { data: row } = await (supabaseAdmin as any)
          .from("ip_packages")
          .select("id, price_usd, slug")
          .or(`id.eq.${packageId},slug.eq.${packageSlug}`)
          .maybeSingle();
        if (row?.price_usd != null) {
          priceUsd = Number(row.price_usd);
          resolvedPackageId = row.id;
        }
      } catch {
        /* fallback */
      }

      const ref = token();
      const { data: orderRow, error } = await (supabaseAdmin as any)
        .from("ip_orders")
        .insert({
          token: ref,
          user_id: userId,
          contact_name: contactName || null,
          contact_email: contactEmail || null,
          contact_phone: contactPhone || null,
          package_id: resolvedPackageId,
          goal,
          target_ai: targetAi,
          brief,
          price_usd: priceUsd,
          status: "awaiting_payment",
        })
        .select("id, token, price_usd")
        .single();

      if (error || !orderRow) {
        console.error("[ip/create-order]", error);
        return Response.json({ error: error?.message || "Could not create order" }, { status: 500 });
      }

      let checkout_url: string | null = null;
      const clientId = process.env.PAYPAL_CLIENT_ID;
      const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
      if (clientId && clientSecret) {
        try {
          const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
          const base =
            process.env.PAYPAL_MODE === "live"
              ? "https://api-m.paypal.com"
              : "https://api-m.sandbox.paypal.com";
          const tokRes = await fetch(`${base}/v1/oauth2/token`, {
            method: "POST",
            headers: {
              Authorization: `Basic ${basic}`,
              "content-type": "application/x-www-form-urlencoded",
            },
            body: "grant_type=client_credentials",
          });
          const tok = await tokRes.json();
          if (tok.access_token) {
            const site = process.env.SITE_URL || "https://www.motio2edit.com";
            const orderRes = await fetch(`${base}/v2/checkout/orders`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${tok.access_token}`,
                "content-type": "application/json",
              },
              body: JSON.stringify({
                intent: "CAPTURE",
                purchase_units: [
                  {
                    custom_id: ref,
                    amount: { currency_code: "USD", value: priceUsd.toFixed(2) },
                    description: `Instant Prompt ${ref}`,
                  },
                ],
                application_context: {
                  return_url: `${site}/instant-prompt?paid=${ref}`,
                  cancel_url: `${site}/instant-prompt?cancel=${ref}`,
                  user_action: "PAY_NOW",
                },
              }),
            });
            const order = await orderRes.json();
            const approve = (order.links || []).find((l: any) => l.rel === "approve");
            checkout_url = approve?.href || null;
            if (order.id) {
              await (supabaseAdmin as any)
                .from("ip_orders")
                .update({ paypal_order_id: order.id })
                .eq("id", orderRow.id);
            }
          }
        } catch (e) {
          console.error("[ip/create-order] paypal", e);
        }
      }

      try {
        const adminEmail = process.env.ADMIN_EMAIL;
        const resend = process.env.RESEND_API_KEY;
        if (adminEmail && resend) {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resend}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              from: process.env.MAIL_FROM || "Motio2edit <noreply@motio2edit.com>",
              to: adminEmail,
              subject: `Instant Prompt ${ref}`,
              text: [
                `Token: ${ref}`,
                `Price: $${priceUsd}`,
                `Target AI: ${targetAi}`,
                `Contact: ${contactName} ${contactEmail} ${contactPhone}`,
                `User: ${userId || "guest"}`,
                `Goal: ${goal}`,
                JSON.stringify(brief, null, 2),
              ].join("\n"),
            }),
          });
        }
      } catch {
        /* ignore */
      }

      return Response.json({ ref, price_usd: priceUsd, checkout_url });
    } catch (e: any) {
      console.error("[api/ip/create-order]", e);
      return Response.json({ error: e?.message || "Server error" }, { status: 500 });
    }
  },
});
