/**
 * POST /api/ps/create-request
 * Recomputes price server-side, inserts ps_requests + ps_files, optional PayPal order.
 */
import { createAPIFileRoute } from "@tanstack/react-start/api";
import { computePsPrice, type PsKind, type PsTask, type PsTurnaround } from "@/lib/photoshopper/pricing";

function token(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "PS-";
  for (let i = 0; i < 8; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

export const APIRoute = createAPIFileRoute("/api/ps/create-request")({
  POST: async ({ request }) => {
    try {
      const body = await request.json().catch(() => ({}));
      const kind = (body.kind === "video" ? "video" : "photo") as PsKind;
      const task = String(body.task || "retouch") as PsTask;
      const itemCount = Math.max(1, Math.floor(Number(body.itemCount) || 1));
      const videoMinutes = Math.max(1, Number(body.videoMinutes) || 1);
      const res4k = !!body.res4k;
      const turnaround = (body.turnaround === "rush" ? "rush" : "std") as PsTurnaround;
      const brief = body.brief && typeof body.brief === "object" ? body.brief : {};
      const files = Array.isArray(body.files) ? body.files : [];
      const contactName = String(body.contactName || "").trim().slice(0, 120);
      const contactEmail = String(body.contactEmail || "").trim().slice(0, 200);
      const contactPhone = String(body.contactPhone || "").trim().slice(0, 40);

      let userId: string | null = null;
      const auth = request.headers.get("authorization") || "";
      if (auth.startsWith("Bearer ")) {
        try {
          const { createClient } = await import("@supabase/supabase-js");
          const url = process.env.SUPABASE_URL!;
          const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
          const sb = createClient(url, key, {
            global: { headers: { Authorization: auth } },
          });
          const { data } = await sb.auth.getUser();
          userId = data.user?.id ?? null;
        } catch {
          /* guest ok */
        }
      }

      if (!userId && !contactEmail && !contactPhone) {
        return Response.json({ error: "Login or provide email/phone" }, { status: 400 });
      }
      if (!userId && !contactName) {
        return Response.json({ error: "Name required" }, { status: 400 });
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      let baseUsd: number | undefined;
      try {
        const { data: row } = await (supabaseAdmin as any)
          .from("ps_pricing")
          .select("base_usd")
          .eq("task", task)
          .eq("kind", kind)
          .maybeSingle();
        if (row?.base_usd != null) baseUsd = Number(row.base_usd);
      } catch {
        /* use fallback */
      }

      const { priceUsd, custom } = computePsPrice({
        kind,
        task,
        itemCount,
        videoMinutes,
        res4k,
        turnaround,
        baseUsd,
      });

      const ref = token();
      const insert: Record<string, unknown> = {
        token: ref,
        user_id: userId,
        contact_name: contactName || null,
        contact_email: contactEmail || null,
        contact_phone: contactPhone || null,
        kind,
        task,
        item_count: itemCount,
        video_minutes: kind === "video" ? videoMinutes : null,
        res_4k: kind === "video" ? res4k : false,
        turnaround,
        brief,
        price_usd: priceUsd,
        status: "awaiting_payment",
      };

      const { data: reqRow, error } = await (supabaseAdmin as any)
        .from("ps_requests")
        .insert(insert)
        .select("id, token, price_usd")
        .single();

      if (error || !reqRow) {
        console.error("[ps/create-request]", error);
        return Response.json({ error: error?.message || "Could not create request" }, { status: 500 });
      }

      if (files.length) {
        const rows = files.slice(0, 20).map((f: any) => ({
          request_id: reqRow.id,
          r2_key: String(f.key || `uploads/pending/${ref}/${f.name}`).slice(0, 500),
          file_name: String(f.name || "file").slice(0, 255),
          size_bytes: Number(f.size) || 0,
          mime: String(f.mime || "application/octet-stream").slice(0, 120),
          role: "upload",
        }));
        await (supabaseAdmin as any).from("ps_files").insert(rows);
      }

      if (custom) {
        return Response.json({
          ref,
          custom: true,
          price_usd: priceUsd,
          message: "Custom quote required",
        });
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
                    description: `Instant Photoshopper ${ref}`,
                  },
                ],
                application_context: {
                  return_url: `${site}/photoshopper?paid=${ref}`,
                  cancel_url: `${site}/photoshopper?cancel=${ref}`,
                  user_action: "PAY_NOW",
                },
              }),
            });
            const order = await orderRes.json();
            const approve = (order.links || []).find((l: any) => l.rel === "approve");
            checkout_url = approve?.href || null;
            if (order.id) {
              await (supabaseAdmin as any)
                .from("ps_requests")
                .update({ paypal_order_id: order.id })
                .eq("id", reqRow.id);
            }
          }
        } catch (e) {
          console.error("[ps/create-request] paypal", e);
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
              subject: `Instant Photoshopper ${ref}`,
              text: [
                `Token: ${ref}`,
                `Price: $${priceUsd}`,
                `Kind: ${kind} / ${task}`,
                `Count: ${itemCount}`,
                `Contact: ${contactName} ${contactEmail} ${contactPhone}`,
                `User: ${userId || "guest"}`,
                JSON.stringify(brief, null, 2),
              ].join("\n"),
            }),
          });
        }
      } catch {
        /* ignore */
      }

      return Response.json({
        ref,
        custom: false,
        price_usd: priceUsd,
        checkout_url,
      });
    } catch (e: any) {
      console.error("[api/ps/create-request]", e);
      return Response.json({ error: e?.message || "Server error" }, { status: 500 });
    }
  },
});
