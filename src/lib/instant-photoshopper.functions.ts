/**
 * Instant Photoshopper jobs + messages + emails (Resend).
 * Tables: photoshopper_jobs, photoshopper_messages (see migration).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_EMAIL, isAdminEmail } from "@/lib/admin-config";

export const JOB_STATUSES = [
  "new_request",
  "reviewing",
  "price_quoted",
  "awaiting_customer_approval",
  "payment_pending",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

const STATUS_LABEL: Record<JobStatus, string> = {
  new_request: "New Request",
  reviewing: "Reviewing",
  price_quoted: "Price Quoted",
  awaiting_customer_approval: "Awaiting Customer Approval",
  payment_pending: "Payment Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

function esc(s: string): string {
  return s.replace(/[<>&]/g, (c) => ({ "<": "<", ">": ">", "&": "&" }[c] as string));
}

async function sendResend(args: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[instant-photoshopper] RESEND_API_KEY missing");
    return { ok: false, error: "not_configured" };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      from: args.from,
      to: [args.to],
      subject: args.subject,
      html: args.html,
    }),
  });
  if (!res.ok) {
    console.error("[instant-photoshopper] Resend", res.status, await res.text());
    return { ok: false, error: "send_failed" };
  }
  return { ok: true };
}

function mailAddresses() {
  const supportEmail = (process.env.SUPPORT_EMAIL || "").trim() || "support@motio2edit.com";
  const adminTo = (process.env.ADMIN_EMAIL || "").trim() || ADMIN_EMAIL || supportEmail;
  const from = `Motio2edit <${supportEmail}>`;
  return { supportEmail, adminTo, from };
}

async function getOrCreateOpenJob(db: any, userId: string) {
  const { data: existing } = await db
    .from("photoshopper_jobs")
    .select("*")
    .eq("user_id", userId)
    .not("status", "in", '("completed","cancelled")')
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return existing;

  const { data: created, error } = await db
    .from("photoshopper_jobs")
    .insert({ user_id: userId, status: "new_request" })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return created;
}

const customerMsgSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  attachmentUrl: z.string().nullable().optional(),
  attachmentName: z.string().nullable().optional(),
});

export const sendPhotoshopperCustomerMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof customerMsgSchema>) => customerMsgSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const db = supabase as any;
    const job = await getOrCreateOpenJob(db, userId);
    const countRes = await db
      .from("photoshopper_messages")
      .select("id", { count: "exact", head: true })
      .eq("job_id", job.id)
      .eq("sender_role", "customer");
    const isFirst = (countRes.count ?? 0) === 0;

    const { data: msg, error } = await db
      .from("photoshopper_messages")
      .insert({
        job_id: job.id,
        user_id: userId,
        sender_role: "customer",
        body: data.message,
        attachment_url: data.attachmentUrl ?? null,
        attachment_name: data.attachmentName ?? null,
        kind: "chat",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await db
      .from("photoshopper_jobs")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", job.id);

    const { data: profile } = await db
      .from("profiles")
      .select("display_name, email")
      .eq("id", userId)
      .maybeSingle();
    const userName = profile?.display_name || "Customer";
    const userEmail = (profile?.email || "").trim();
    const { adminTo, from } = mailAddresses();

    if (isFirst) {
      await sendResend({
        from,
        to: adminTo,
        subject: `[Instant Photoshopper] New request ${String(job.id).slice(0, 8)}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="background:#FF6A1A;color:#fff;padding:12px">New Instant Photoshopper request</h2><p><b>Job:</b> ${esc(job.id)}</p><p><b>Customer:</b> ${esc(userName)} (${esc(userEmail || "—")})</p><p><b>Message:</b><br/>${esc(data.message).replace(/\n/g, "<br/>")}</p>${data.attachmentUrl ? `<p><a href="${esc(data.attachmentUrl)}">Attachment</a></p>` : ""}<p><a href="https://motio2edit.com/admin/photoshopper">Open Photoshopper inbox</a></p></div>`,
      });
      if (userEmail) {
        await sendResend({
          from,
          to: userEmail,
          subject: "Your Motio2edit Photoshopper Request Has Been Received!",
          html: `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="background:#FF6A1A;color:#fff;padding:12px">Request received</h2><p>Hello ${esc(userName)},</p><p>Thank you for choosing Motio2edit Instant Photoshopper!</p><p>We've received your editing request and are connecting you with a professional editing expert.</p><p>Our team will review your requirements and contact you through your Motio2edit chat to discuss the price and editing details.</p><p><b>No work will begin until you approve the quoted price.</b></p><p>The Motio2edit Team</p></div>`,
        });
      }
      await db.from("photoshopper_messages").insert({
        job_id: job.id,
        user_id: userId,
        sender_role: "system",
        body: "Your request has been received successfully! We're connecting you with an editing expert. You'll receive an update as soon as our team responds.",
        kind: "system",
      });
    }

    return {
      ok: true as const,
      jobId: job.id as string,
      status: STATUS_LABEL[(job.status as JobStatus) || "new_request"] || job.status,
      message: msg,
    };
  });

export const listMyPhotoshopperMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const db = supabase as any;
    const { data: job } = await db
      .from("photoshopper_jobs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!job) return { jobId: null, status: null, messages: [] };
    const { data: messages } = await db
      .from("photoshopper_messages")
      .select("*")
      .eq("job_id", job.id)
      .order("created_at", { ascending: true });
    return {
      jobId: job.id as string,
      status: STATUS_LABEL[(job.status as JobStatus) || "new_request"] || job.status,
      quotedPrice: job.quoted_price_cents,
      currency: job.currency,
      messages: messages || [],
    };
  });

export const listPhotoshopperJobsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { status?: string }) => z.object({ status: z.string().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const email = (context as any).claims?.email || (context as any).user?.email;
    if (!isAdminEmail(email)) throw new Error("Forbidden");
    const db = context.supabase as any;
    let q = db.from("photoshopper_jobs").select("*, profiles:user_id(display_name, email)").order("updated_at", { ascending: false }).limit(100);
    if (data.status) q = q.eq("status", data.status);
    const { data: jobs, error } = await q;
    if (error) throw new Error(error.message);
    return { jobs: jobs || [] };
  });

export const sendPhotoshopperTeamMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    jobId: string;
    message: string;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    kind?: "chat" | "deliverable" | "quote";
  }) =>
    z
      .object({
        jobId: z.string().uuid(),
        message: z.string().trim().min(1).max(4000),
        attachmentUrl: z.string().nullable().optional(),
        attachmentName: z.string().nullable().optional(),
        kind: z.enum(["chat", "deliverable", "quote"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const email = (context as any).claims?.email || (context as any).user?.email;
    if (!isAdminEmail(email)) throw new Error("Forbidden");
    const db = context.supabase as any;
    const { data: job } = await db.from("photoshopper_jobs").select("*").eq("id", data.jobId).single();
    if (!job) throw new Error("Job not found");
    const { data: msg, error } = await db
      .from("photoshopper_messages")
      .insert({
        job_id: data.jobId,
        user_id: job.user_id,
        sender_role: "team",
        body: data.message,
        attachment_url: data.attachmentUrl ?? null,
        attachment_name: data.attachmentName ?? null,
        kind: data.kind || "chat",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await db.from("photoshopper_jobs").update({ updated_at: new Date().toISOString() }).eq("id", data.jobId);
    const { data: profile } = await db.from("profiles").select("email, display_name").eq("id", job.user_id).maybeSingle();
    const userEmail = (profile?.email || "").trim();
    const { from } = mailAddresses();
    if (userEmail) {
      const subject =
        data.kind === "deliverable"
          ? "Your Motio2edit edited media is ready"
          : data.kind === "quote"
            ? "Price quote for your Instant Photoshopper request"
            : "New reply on your Instant Photoshopper chat";
      await sendResend({
        from,
        to: userEmail,
        subject,
        html: `<div style="font-family:Arial,sans-serif"><p>Hello ${esc(profile?.display_name || "there")},</p><p>${esc(data.message).replace(/\n/g, "<br/>")}</p>${data.attachmentUrl ? `<p><a href="${esc(data.attachmentUrl)}">View attachment</a></p>` : ""}<p><a href="https://motio2edit.com/instant-photoshopper">Open chat</a></p></div>`,
      });
    }
    return { ok: true as const, message: msg };
  });

export const updatePhotoshopperJobStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    jobId: string;
    status: JobStatus;
    quotedPriceCents?: number;
    currency?: string;
    paymentVerified?: boolean;
  }) =>
    z
      .object({
        jobId: z.string().uuid(),
        status: z.enum(JOB_STATUSES),
        quotedPriceCents: z.number().int().nonnegative().optional(),
        currency: z.string().optional(),
        paymentVerified: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const email = (context as any).claims?.email || (context as any).user?.email;
    if (!isAdminEmail(email)) throw new Error("Forbidden");
    const db = context.supabase as any;
    const { data: job } = await db.from("photoshopper_jobs").select("*").eq("id", data.jobId).single();
    if (!job) throw new Error("Job not found");
    if (data.status === "in_progress" && !job.payment_verified && !data.paymentVerified) {
      throw new Error("Payment must be verified before marking In Progress");
    }
    const patch: Record<string, unknown> = { status: data.status, updated_at: new Date().toISOString() };
    if (data.quotedPriceCents != null) patch.quoted_price_cents = data.quotedPriceCents;
    if (data.currency) patch.currency = data.currency;
    if (data.paymentVerified) patch.payment_verified = true;
    if (data.status === "completed") patch.completed_at = new Date().toISOString();
    const { error } = await db.from("photoshopper_jobs").update(patch).eq("id", data.jobId);
    if (error) throw new Error(error.message);
    const note =
      data.status === "price_quoted" && data.quotedPriceCents != null
        ? `Price quoted: ${((data.quotedPriceCents || 0) / 100).toFixed(2)} ${data.currency || job.currency || "USD"}. Please approve in chat before work begins.`
        : data.status === "completed"
          ? "Your edited media is ready! You can preview and download your completed files directly from this conversation."
          : `Status updated to: ${STATUS_LABEL[data.status]}`;
    await db.from("photoshopper_messages").insert({
      job_id: data.jobId,
      user_id: job.user_id,
      sender_role: "system",
      body: note,
      kind: data.status === "price_quoted" ? "quote" : data.status === "completed" ? "deliverable" : "system",
    });
    const { data: profile } = await db.from("profiles").select("email, display_name").eq("id", job.user_id).maybeSingle();
    const userEmail = (profile?.email || "").trim();
    const { from } = mailAddresses();
    if (userEmail && (data.status === "price_quoted" || data.status === "completed")) {
      await sendResend({
        from,
        to: userEmail,
        subject: data.status === "completed" ? "Your Motio2edit edited media is ready" : "Price quote for your Instant Photoshopper request",
        html: `<p>${esc(note)}</p><p><a href="https://motio2edit.com/instant-photoshopper">Open chat</a></p>`,
      });
    }
    return { ok: true as const, status: data.status };
  });

export const listPhotoshopperJobMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { jobId: string }) => z.object({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = (context as any).claims?.email || (context as any).user?.email;
    const db = context.supabase as any;
    const { data: job } = await db.from("photoshopper_jobs").select("*").eq("id", data.jobId).single();
    if (!job) throw new Error("Not found");
    if (!isAdminEmail(email) && job.user_id !== context.userId) throw new Error("Forbidden");
    const { data: messages } = await db
      .from("photoshopper_messages")
      .select("*")
      .eq("job_id", data.jobId)
      .order("created_at", { ascending: true });
    return { job, messages: messages || [] };
  });

export const submitInstantPhotoshopperRequest = sendPhotoshopperCustomerMessage;
