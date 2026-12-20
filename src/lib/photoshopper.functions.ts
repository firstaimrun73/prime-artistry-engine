/**
 * Instant Photoshopper — professional manual edit requests + PayPal + admin.
 * Guest-safe submit (service role). Paid jobs require verified PayPal capture.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EDIT_CATEGORIES = [
  "restore_old",
  "remove_objects",
  "background",
  "improve_quality",
  "portrait_retouch",
  "product",
  "clothing_details",
  "not_sure",
  "custom",
] as const;

const requestSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  categories: z.array(z.enum(EDIT_CATEGORIES)).min(1).max(10),
  description: z.string().trim().min(20).max(2000),
  photoPaths: z.array(z.string().min(3).max(500)).min(1).max(20),
  referencePaths: z.array(z.string().min(3).max(500)).max(10).optional().default([]),
  serviceType: z.enum(["standard_free", "priority", "express"]),
  photoCount: z.number().int().min(1).max(20),
  quotedTotalUsd: z.number().min(0).max(5000),
});

function ticketCode(id: string): string {
  return `PS-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
}

function esc(s: string): string {
  return String(s)
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """)
    .replace(/'/g, "&#39;");
}

/** Optional signed-in user from Bearer token. Never trust client-supplied userId. */
async function tryAuthUserId(): Promise<string | null> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const authHeader = request?.headers?.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined as any },
    });
    const { data, error } = await (supabase.auth as any).getClaims(token);
    if (error || !data?.claims?.sub) return null;
    return String(data.claims.sub);
  } catch {
    return null;
  }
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
    body: JSON.stringify({ from: args.from, to: [args.to], subject: args.subject, html: args.html }),
  });
  if (!res.ok) {
    console.error("[photoshopper] Resend failed:", res.status, await res.text());
    throw new Error("EMAIL_SEND_FAILED");
  }
}

export function quotePhotoshopperUsd(args: {
  photoCount: number;
  serviceType: "standard_free" | "priority" | "express";
}): number {
  if (args.serviceType === "standard_free") return 0;
  const base = Math.max(1, args.photoCount) * 3.99;
  if (args.serviceType === "express") return Math.round(base * 1.75 * 100) / 100;
  return Math.round(base * 1.25 * 100) / 100;
}

function parseMeta(message: string | null | undefined): Record<string, unknown> | null {
  if (!message) return null;
  const idx = message.indexOf("META_JSON:");
  if (idx < 0) return null;
  try {
    return JSON.parse(message.slice(idx + "META_JSON:".length));
  } catch {
    return null;
  }
}

async function insertTicket(
  supabaseAdmin: any,
  rowBase: Record<string, unknown>,
  body: string,
): Promise<{ id: string; created_at?: string }> {
  let lastErr = "";
  for (const contentCol of ["message", "body"] as const) {
    const payload = { ...rowBase, [contentCol]: body };
    const { data: inserted, error } = await supabaseAdmin
      .from("support_tickets")
      .insert(payload)
      .select("id, created_at")
      .single();
    if (!error && inserted) return inserted;
    lastErr = error?.message || "insert failed";
  }
  throw new Error(lastErr || "Could not create ticket");
}

export const submitPhotoshopperRequest = createServerFn({ method: "POST" })
  .inputValidator((d: z.infer<typeof requestSchema>) => requestSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Ownership only from verified session — ignore any client-supplied identity.
    const authUserId = await tryAuthUserId();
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
    const allPaths = [...data.photoPaths, ...(data.referencePaths || [])];
    for (const path of allPaths) {
      if (
        !path.startsWith("instant-photoshopper/") ||
        path.includes("..") ||
        path.includes("//")
      ) {
        throw new Error("Invalid upload path.");
      }
    }
    const isPaid = data.serviceType !== "standard_free";
    const paymentStatus = isPaid ? "payment_pending" : "not_required";
    const subject = `[Instant Photoshopper] ${data.serviceType} · ${data.photoCount} photo(s)`;
    const meta = {
      kind: "instant_photoshopper",
      serviceType: data.serviceType,
      categories: data.categories,
      photoCount: data.photoCount,
      quotedTotalUsd: serverQuote,
      currency: "USD",
      paymentStatus,
      paymentRef: null as string | null,
      photoPaths: data.photoPaths,
      referencePaths: data.referencePaths || [],
      assignedTo: null as string | null,
      expectedTurnaround:
        data.serviceType === "express"
          ? "under_30m_target"
          : data.serviceType === "priority"
            ? "priority_queue"
            : "standard_queue",
      adminNotes: [] as { at: string; text: string }[],
      customer: {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone || null,
        country: data.country || null,
        userId: authUserId,
      },
    };
    const body = [
      "=== INSTANT PHOTOSHOPPER REQUEST ===",
      `Service: ${data.serviceType}`,
      `Payment status: ${paymentStatus}`,
      `Customer: ${data.fullName}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone || "—"}`,
      `Country: ${data.country || "—"}`,
      `User ID: ${authUserId || "guest"}`,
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
      "META_JSON:" + JSON.stringify(meta),
    ].join("\n");
    const rowBase: Record<string, unknown> = {
      subject,
      status: "open",
      priority:
        data.serviceType === "express" ? "high" : data.serviceType === "priority" ? "normal" : "low",
      category: "other",
      attachment_url: data.photoPaths[0] || null,
    };
    if (authUserId) rowBase.user_id = authUserId;
    const row = await insertTicket(supabaseAdmin, rowBase, body);
    const code = ticketCode(row.id);
    const supportEmail = process.env.SUPPORT_EMAIL || "support@motio2edit.com";
    const fromEmail = `Motio2Edit Support <${supportEmail}>`;
    let emailError: string | null = null;
    try {
      await sendResendEmail({
        from: fromEmail,
        to: supportEmail,
        subject: `[Photoshopper ${code}] ${data.serviceType} · ${data.photoCount} photos`,
        html: `<p>Ticket ${esc(code)} from ${esc(data.fullName)} <${esc(data.email)}>. Service ${esc(data.serviceType)}. Quote ${isPaid ? "$" + serverQuote.toFixed(2) : "FREE"}. Payment: ${paymentStatus}. Photos: ${data.photoCount}.</p><p>${esc(data.description).replace(/\n/g, "<br/>")}</p><p>Paths:<br/>${data.photoPaths.map(esc).join("<br/>")}</p>`,
      });
      await sendResendEmail({
        from: fromEmail,
        to: data.email,
        subject: `Your photo request ${code}`,
        html: `<p>Hi ${esc(data.fullName)}, request <b>${esc(code)}</b> is recorded. Status: ${isPaid ? "Awaiting payment verification" : "Free standard queue"}.</p>`,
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

export const createPhotoshopperPaypalOrder = createServerFn({ method: "POST" })
  .inputValidator((d: { ticketId: string }) => z.object({ ticketId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createPaypalOrder } = await import("@/lib/payments.server");
    const { data: ticket, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, subject, message, body, status")
      .eq("id", data.ticketId)
      .maybeSingle();
    if (error || !ticket) throw new Error("Ticket not found");
    const content = (ticket as any).message || (ticket as any).body || "";
    const meta = parseMeta(content);
    if (!meta || meta.kind !== "instant_photoshopper") throw new Error("Not a Photoshopper ticket");
    if (meta.paymentStatus === "paid") throw new Error("This request is already paid");
    if (meta.serviceType === "standard_free") throw new Error("Free standard requests do not require payment");
    const amountUSD = Number(meta.quotedTotalUsd);
    if (!Number.isFinite(amountUSD) || amountUSD <= 0) throw new Error("Invalid quote on ticket");
    const internalOrderId = `ps_pp_${ticket.id.slice(0, 8)}_${Date.now()}`;
    const order = await createPaypalOrder({
      amountUSD,
      referenceId: internalOrderId,
      description: `Motio2edit Instant Photoshopper ${ticketCode(ticket.id)}`,
    });
    meta.pendingPaypalOrderId = order.id;
    meta.pendingInternalOrderId = internalOrderId;
    const nextBody = content.replace(/META_JSON:[\s\S]*$/, "META_JSON:" + JSON.stringify(meta));
    const col = (ticket as any).message != null ? "message" : "body";
    await supabaseAdmin.from("support_tickets").update({ [col]: nextBody }).eq("id", ticket.id);
    try {
      await (supabaseAdmin as any).from("payment_transactions").insert({
        user_id: (meta.customer as any)?.userId || null,
        payment_method: "paypal",
        amount: amountUSD,
        currency: "USD",
        credits_purchased: 0,
        transaction_id: internalOrderId,
        gateway_order_id: order.id,
        payment_status: "pending",
        metadata: { kind: "instant_photoshopper", ticket_id: ticket.id, serviceType: meta.serviceType },
      });
    } catch (e) {
      console.warn("[photoshopper] payment_transactions insert skipped:", e);
    }
    return { orderId: order.id, internalOrderId, amountUSD, ticketId: ticket.id, code: ticketCode(ticket.id) };
  });

export const capturePhotoshopperPaypalPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { ticketId: string; orderId: string }) =>
    z.object({ ticketId: z.string().uuid(), orderId: z.string().min(3) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { capturePaypalOrder } = await import("@/lib/payments.server");
    const { data: ticket, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, subject, message, body, status")
      .eq("id", data.ticketId)
      .maybeSingle();
    if (error || !ticket) throw new Error("Ticket not found");
    const content = (ticket as any).message || (ticket as any).body || "";
    const meta = parseMeta(content);
    if (!meta || meta.kind !== "instant_photoshopper") throw new Error("Not a Photoshopper ticket");
    if (meta.paymentStatus === "paid") {
      return { success: true, alreadyPaid: true, code: ticketCode(ticket.id), amountUSD: Number(meta.quotedTotalUsd) };
    }
    const expected = Number(meta.quotedTotalUsd);
    if (!Number.isFinite(expected) || expected <= 0) throw new Error("Invalid quote");
    if (meta.pendingPaypalOrderId && meta.pendingPaypalOrderId !== data.orderId) {
      throw new Error("Order does not match this ticket");
    }
    const captured = await capturePaypalOrder(data.orderId);
    const capture = captured?.purchase_units?.[0]?.payments?.captures?.[0];
    const capStatus = capture?.status;
    if (capStatus !== "COMPLETED" && String(captured?.status) !== "COMPLETED") {
      throw new Error(`Payment not completed (${captured?.status || capStatus || "unknown"})`);
    }
    const paidValue = Number(capture?.amount?.value);
    const paidCurrency = String(capture?.amount?.currency_code || "");
    if (paidCurrency !== "USD") throw new Error("Currency mismatch");
    if (!Number.isFinite(paidValue) || Math.abs(paidValue - expected) > 0.02) {
      throw new Error(`Amount mismatch: expected ${expected}, got ${paidValue}`);
    }
    const captureId = String(capture?.id || data.orderId);
    meta.paymentStatus = "paid";
    meta.paymentRef = captureId;
    meta.paidAt = new Date().toISOString();
    meta.paidAmountUsd = paidValue;
    const nextBody = content.replace(/META_JSON:[\s\S]*$/, "META_JSON:" + JSON.stringify(meta));
    const col = (ticket as any).message != null ? "message" : "body";
    const subject = String((ticket as any).subject || "").replace(
      /^\[Instant Photoshopper\]/,
      "[Instant Photoshopper PAID]",
    );
    await supabaseAdmin
      .from("support_tickets")
      .update({ [col]: nextBody, subject, status: "open", priority: "high" })
      .eq("id", ticket.id);
    try {
      await (supabaseAdmin as any)
        .from("payment_transactions")
        .update({ payment_status: "completed", gateway_payment_id: captureId, gateway_response: captured })
        .eq("gateway_order_id", data.orderId);
    } catch {
      /* ignore */
    }
    const supportEmail = process.env.SUPPORT_EMAIL || "support@motio2edit.com";
    const fromEmail = `Motio2Edit Support <${supportEmail}>`;
    const code = ticketCode(ticket.id);
    const customerEmail = String((meta.customer as any)?.email || "");
    try {
      await sendResendEmail({
        from: fromEmail,
        to: supportEmail,
        subject: `[Photoshopper PAID ${code}] $${paidValue.toFixed(2)} USD`,
        html: `<p>Ticket ${esc(code)} paid $${paidValue.toFixed(2)} USD. Capture ${esc(captureId)}.</p>`,
      });
      if (customerEmail) {
        await sendResendEmail({
          from: fromEmail,
          to: customerEmail,
          subject: `Payment received for ${code}`,
          html: `<p>Payment of $${paidValue.toFixed(2)} USD verified for ${esc(code)}.</p>`,
        });
      }
    } catch (e) {
      console.error("[photoshopper] post-pay email:", e);
    }
    return { success: true, alreadyPaid: false, code, amountUSD: paidValue, captureId };
  });

export const listPhotoshopperTicketsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.claims as any, "photoshopper.list");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, subject, status, priority, created_at, message, body, attachment_url, user_id")
      .ilike("subject", "%Instant Photoshopper%")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data || []).map((t: any) => {
      const content = t.message || t.body || "";
      const meta = parseMeta(content);
      return {
        id: t.id,
        code: ticketCode(t.id),
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        created_at: t.created_at,
        attachment_url: t.attachment_url,
        user_id: t.user_id,
        meta,
        descriptionPreview:
          content.split("--- Description ---")[1]?.split("---")[0]?.trim()?.slice(0, 280) || "",
      };
    });
  });

export const updatePhotoshopperTicketAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    ticketId: string;
    status?: string;
    assignedTo?: string | null;
    adminNote?: string;
    revisedQuoteUsd?: number;
    expectedTurnaround?: string;
  }) =>
    z
      .object({
        ticketId: z.string().uuid(),
        status: z.string().max(40).optional(),
        assignedTo: z.string().max(200).nullable().optional(),
        adminNote: z.string().max(2000).optional(),
        revisedQuoteUsd: z.number().min(0).max(10000).optional(),
        expectedTurnaround: z.string().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.claims as any, "photoshopper.update");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ticket, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, message, body, status")
      .eq("id", data.ticketId)
      .maybeSingle();
    if (error || !ticket) throw new Error("Ticket not found");
    const content = (ticket as any).message || (ticket as any).body || "";
    const meta = parseMeta(content) || { kind: "instant_photoshopper" };
    if (data.assignedTo !== undefined) meta.assignedTo = data.assignedTo;
    if (data.expectedTurnaround) meta.expectedTurnaround = data.expectedTurnaround;
    if (typeof data.revisedQuoteUsd === "number") {
      meta.revisedQuoteUsd = data.revisedQuoteUsd;
      meta.quotedTotalUsd = data.revisedQuoteUsd;
    }
    if (data.adminNote?.trim()) {
      const notes = Array.isArray(meta.adminNotes) ? (meta.adminNotes as any[]) : [];
      notes.push({ at: new Date().toISOString(), text: data.adminNote.trim() });
      meta.adminNotes = notes;
    }
    const nextBody = content.includes("META_JSON:")
      ? content.replace(/META_JSON:[\s\S]*$/, "META_JSON:" + JSON.stringify(meta))
      : content + "\nMETA_JSON:" + JSON.stringify(meta);
    const col = (ticket as any).message != null ? "message" : "body";
    const patch: Record<string, unknown> = { [col]: nextBody };
    if (data.status) patch.status = data.status;
    const { error: upErr } = await supabaseAdmin.from("support_tickets").update(patch).eq("id", data.ticketId);
    if (upErr) throw new Error(upErr.message);
    return { ok: true, id: data.ticketId, meta };
  });

export const signPhotoshopperPathAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { path: string }) => z.object({ path: z.string().min(3).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.claims as any, "photoshopper.sign");
    if (!data.path.startsWith("instant-photoshopper/") || data.path.includes("..")) {
      throw new Error("Invalid path");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("uploads")
      .createSignedUrl(data.path, 60 * 30);
    if (error || !signed?.signedUrl) throw new Error(error?.message || "Sign failed");
    return { url: signed.signedUrl };
  });
