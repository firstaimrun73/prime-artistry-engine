/**
 * Instant Photoshopper — professional manual edit requests.
 * Guest-safe server functions (service role insert + Resend).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const EDIT_CATEGORIES = [
  "remove_objects",
  "background",
  "restore_old",
  "repair_damage",
  "improve_quality",
  "skin_retouch",
  "product",
  "clothing_details",
  "color_lighting",
  "custom",
] as const;

const requestSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  categories: z.array(z.enum(EDIT_CATEGORIES)).min(1).max(10),
  description: z.string().trim().min(100).max(2000),
  photoPaths: z.array(z.string().min(3).max(500)).min(1).max(20),
  referencePaths: z.array(z.string().min(3).max(500)).max(10).optional().default([]),
  serviceType: z.enum(["standard_free", "priority", "express"]),
  photoCount: z.number().int().min(1).max(20),
  quotedTotalUsd: z.number().min(0).max(5000),
  userId: z.string().uuid().optional().nullable(),
});

function ticketCode(id: string): string {
  return `PS-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
}

function esc(s: string): string {
  return s.replace(/[<>&]/g, (c) => ({ "<": "<", ">": ">", "&": "&" }[c] as string));
}

async function sendResendEmail(args: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[photoshopper] RESEND_API_KEY not configured — skipping email");
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      from: args.from,
      to: [args.to],
      subject: args.subject,
      html: args.html,
    }),
  });
  if (!res.ok) {
    console.error("[photoshopper] Resend failed:", res.status, await res.text());
    throw new Error("EMAIL_SEND_FAILED");
  }
}

/** Transparent quote: base $3.99/photo; priority +25%; express +75%. */
export function quotePhotoshopperUsd(args: {
  photoCount: number;
  serviceType: "standard_free" | "priority" | "express";
}): number {
  if (args.serviceType === "standard_free") return 0;
  const base = Math.max(1, args.photoCount) * 3.99;
  if (args.serviceType === "express") return Math.round(base * 1.75 * 100) / 100;
  return Math.round(base * 1.25 * 100) / 100;
}

export const submitPhotoshopperRequest = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof requestSchema>) => requestSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const serverQuote = quotePhotoshopperUsd({
      photoCount: data.photoCount,
      serviceType: data.serviceType,
    });
    if (data.serviceType !== "standard_free" && data.quotedTotalUsd + 0.01 < serverQuote) {
      throw new Error("Price mismatch. Please refresh and try again.");
    }
    if (data.photoCount !== data.photoPaths.length) {
      throw new Error("Photo count does not match uploads.");
    }

    const isPaid = data.serviceType !== "standard_free";
    const status = isPaid ? "payment_pending" : "open";
    const subject = `[Instant Photoshopper] ${data.serviceType} · ${data.photoCount} photo(s)`;

    const body = [
      "=== INSTANT PHOTOSHOPPER REQUEST ===",
      `Service: ${data.serviceType}`,
      `Status: ${status}`,
      `Customer: ${data.fullName}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone || "—"}`,
      `Country: ${data.country || "—"}`,
      `User ID: ${data.userId || "guest"}`,
      `Photos: ${data.photoCount}`,
      `Quote USD: ${isPaid ? serverQuote.toFixed(2) : "0.00 (FREE standard queue)"}`,
      `Categories: ${data.categories.join(", ")}`,
      "",
      "--- Description ---",
      data.description,
      "",
      "--- Photo storage paths ---",
      ...data.photoPaths.map((p, i) => `${i + 1}. ${p}`),
      "",
      "--- Reference paths ---",
      ...(data.referencePaths?.length
        ? data.referencePaths.map((p, i) => `${i + 1}. ${p}`)
        : ["(none)"]),
      "",
      "META_JSON:" +
        JSON.stringify({
          kind: "instant_photoshopper",
          serviceType: data.serviceType,
          categories: data.categories,
          photoCount: data.photoCount,
          quotedTotalUsd: serverQuote,
          photoPaths: data.photoPaths,
          referencePaths: data.referencePaths || [],
          customer: {
            fullName: data.fullName,
            email: data.email,
            phone: data.phone || null,
            country: data.country || null,
            userId: data.userId || null,
          },
        }),
    ].join("\n");

    const rowBase: Record<string, unknown> = {
      subject,
      status: status === "payment_pending" ? "open" : status,
      priority:
        data.serviceType === "express"
          ? "high"
          : data.serviceType === "priority"
            ? "normal"
            : "low",
      category: "other",
      attachment_url: data.photoPaths[0] || null,
    };
    if (data.userId) rowBase.user_id = data.userId;

    let row: { id: string; created_at?: string } | null = null;
    let lastErr = "";

    for (const contentCol of ["message", "body"] as const) {
      const payload = { ...rowBase, [contentCol]: body };
      const { data: inserted, error } = await supabaseAdmin
        .from("support_tickets")
        .insert(payload)
        .select("id, created_at")
        .single();
      if (!error && inserted) {
        row = inserted;
        break;
      }
      lastErr = error?.message || "insert failed";
    }
    if (!row) {
      console.error("[photoshopper] insert failed:", lastErr);
      throw new Error("Could not create your request. Please try again or contact support.");
    }

    const code = ticketCode(row.id);
    const supportEmail = process.env.SUPPORT_EMAIL || "support@motio2edit.com";
    const fromEmail = `Motio2Edit Support <${supportEmail}>`;

    const supportHtml = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto">
      <div style="background:#0E0C0A;color:#F5F1EC;padding:20px;border-radius:8px 8px 0 0">
        <h2 style="margin:0;color:#FF6A1A">Instant Photoshopper ${code}</h2>
      </div>
      <div style="background:#f9f9f9;padding:24px;border:1px solid #eee;border-radius:0 0 8px 8px">
        <p><b>Ticket:</b> ${esc(code)}</p>
        <p><b>Customer:</b> ${esc(data.fullName)} <${esc(data.email)}></p>
        <p><b>Service:</b> ${esc(data.serviceType)} · <b>Photos:</b> ${data.photoCount}</p>
        <p><b>Quote:</b> ${isPaid ? `$${serverQuote.toFixed(2)} USD` : "FREE standard queue"}</p>
        <p><b>Payment:</b> ${isPaid ? "PENDING verification" : "Not required"}</p>
        <p><b>Categories:</b> ${esc(data.categories.join(", "))}</p>
        <p><b>Description:</b><br/>${esc(data.description).replace(/\n/g, "<br/>")}</p>
        <p><b>Storage paths:</b><br/>${data.photoPaths.map((p) => esc(p)).join("<br/>")}</p>
      </div>
    </div>`;

    const userHtml = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto">
      <div style="background:#0E0C0A;color:#F5F1EC;padding:20px;border-radius:8px 8px 0 0">
        <h2 style="margin:0;color:#FF6A1A">We received your photo request</h2>
      </div>
      <div style="background:#f9f9f9;padding:24px;border:1px solid #eee;border-radius:0 0 8px 8px">
        <p>Hi ${esc(data.fullName)},</p>
        <p>Your Instant Photoshopper request <b>${esc(code)}</b> is recorded.</p>
        <p><b>Service:</b> ${esc(data.serviceType)}<br/>
        <b>Photos:</b> ${data.photoCount}<br/>
        <b>Status:</b> ${isPaid ? "Awaiting payment confirmation" : "In the free standard queue"}</p>
        <p>Our team will review capacity and reply by email.</p>
        <p style="margin-top:16px">— Motio2edit Support</p>
      </div>
    </div>`;

    let emailError: string | null = null;
    try {
      await sendResendEmail({
        from: fromEmail,
        to: supportEmail,
        subject: `[Photoshopper ${code}] ${data.serviceType} · ${data.photoCount} photos`,
        html: supportHtml,
      });
      await sendResendEmail({
        from: fromEmail,
        to: data.email,
        subject: `Your photo request ${code}`,
        html: userHtml,
      });
    } catch (err) {
      emailError = err instanceof Error ? err.message : "EMAIL_SEND_FAILED";
    }

    return {
      id: row.id,
      code,
      status: isPaid ? "payment_pending" : "submitted",
      quotedTotalUsd: serverQuote,
      emailError,
      requiresPayment: isPaid,
    };
  });
