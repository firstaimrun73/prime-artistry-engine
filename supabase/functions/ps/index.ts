import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const env = (k: string) => Deno.env.get(k)!;
const SITE = () => Deno.env.get("SITE_URL") || "https://www.motio2edit.com";

/** Production www + apex + Motio2edit Vercel previews. */
function allowedOrigin(origin: string | null): string {
  const primary = "https://www.motio2edit.com";
  if (!origin) return primary;
  try {
    const host = new URL(origin).hostname;
    if (host === "www.motio2edit.com" || host === "motio2edit.com") return origin;
    if (host.endsWith(".vercel.app") && host.includes("motio2edit")) return origin;
  } catch {
    /* ignore */
  }
  return primary;
}

function corsHeaders(req: Request) {
  return {
    "Access-Control-Allow-Origin": allowedOrigin(req.headers.get("Origin")),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  const reply = (d: unknown, status = 200) =>
    new Response(JSON.stringify(d), {
      status,
      headers: { ...cors, "content-type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
    const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
    const {
      data: { user },
    } = await db.auth.getUser(token);
    if (!user) return reply({ error: "Sign in" }, 401);

    const body = await req.json();
    const { action, ticketId, name, size, type, key } = body as {
      action?: string;
      ticketId?: string;
      name?: string;
      size?: number;
      type?: string;
      key?: string;
    };

    const { data: a } = await db.from("ps_admins").select().eq("user_id", user.id).maybeSingle();
    const q = db.from("ps_tickets").select("*");
    const { data: t } = await (a ? q.eq("id", ticketId) : q.eq("user_id", user.id)).maybeSingle();
    if (!t) return reply({ error: "No request" }, 404);

    const mail = async (to: string, subject: string, text: string) => {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env("RESEND_API_KEY")}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ from: env("MAIL_FROM"), to, subject, text }),
      });
      if (!r.ok) throw new Error("Email failed");
    };

    if (action === "new_ticket") {
      if (!a && !t.admin_mailed) {
        await mail(
          env("ADMIN_EMAIL"),
          `#${t.ticket_no} New edit request: ${t.name}`,
          `ID: #${t.ticket_no}\n${t.name} <${t.email}>\nCountry: ${t.country}\nPhotos: ${t.photos}  Videos: ${t.videos}\n\n${t.request}`,
        );
        await db.from("ps_tickets").update({ admin_mailed: true }).eq("id", t.id);
      }
      return reply({ ok: true });
    }

    if (action === "notify") {
      const old = (d: string | null, min: number) =>
        !d || Date.now() - Date.parse(d) > min * 60000;
      if (a && old(t.seen_at, 2) && old(t.emailed_at, 15)) {
        await mail(
          t.email,
          `#${t.ticket_no} Your Motio2edit editor replied`,
          `${t.alias} sent you a message about ticket #${t.ticket_no}: ${SITE()}/photoshopper`,
        );
        await db.from("ps_tickets").update({ emailed_at: new Date().toISOString() }).eq("id", t.id);
      }
      return reply({ ok: true });
    }

    if (!a && t.status !== "paid") return reply({ error: "Payment needed" }, 403);

    const r2 = new AwsClient({
      accessKeyId: env("R2_ACCESS_KEY_ID"),
      secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
      service: "s3",
      region: "auto",
    });
    const base = `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${env("R2_BUCKET")}/`;

    if (action === "upload") {
      if (!(size > 0 && size <= 500 * 1024 * 1024)) return reply({ error: "Max 500 MB" }, 400);
      if (!/^(image|video)\/|zip/.test(type || "") && !/\.(psd|zip)$/i.test(name || ""))
        return reply({ error: "Photo, video, PSD or ZIP only" }, 400);
      const k = `ps/${t.id}/${crypto.randomUUID()}-${String(name).replace(/[^\w.-]/g, "_")}`;
      const s = await r2.sign(
        new Request(base + k + "?X-Amz-Expires=3600", {
          method: "PUT",
          headers: { "content-length": String(size) },
        }),
        { aws: { signQuery: true, allHeaders: true } },
      );
      return reply({ url: s.url, key: k });
    }

    if (action === "file_sent") {
      if (!String(key).startsWith(`ps/${t.id}/`)) return reply({ error: "Denied" }, 403);
      if (!a) {
        const s = await r2.sign(new Request(base + key + "?X-Amz-Expires=604800"), {
          aws: { signQuery: true },
        });
        await mail(
          env("ADMIN_EMAIL"),
          `#${t.ticket_no} New file from ${t.name}`,
          `ID: #${t.ticket_no}\n${t.name} <${t.email}>\nDownload (valid 7 days):\n${s.url}`,
        );
      }
      return reply({ ok: true });
    }

    if (action === "download") {
      if (!String(key).startsWith(`ps/${t.id}/`)) return reply({ error: "Denied" }, 403);
      const s = await r2.sign(new Request(base + key + "?X-Amz-Expires=600"), {
        aws: { signQuery: true },
      });
      return reply({ url: s.url });
    }

    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: "Something went wrong" }, 500);
  }
});
