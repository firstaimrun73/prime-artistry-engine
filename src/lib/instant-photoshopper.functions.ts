/**
 * Instant Photoshopper request + email notifications (Resend).
 * Uses SUPPORT_EMAIL / ADMIN_EMAIL from env — never invents addresses.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_EMAIL } from "@/lib/admin-config";

const inputSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  attachmentUrl: z.string().nullable().optional(),
  attachmentName: z.string().nullable().optional(),
});

function esc(s: string): string {
  return s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] as string));
}

async function sendResend(args: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[instant-photoshopper] RESEND_API_KEY missing — skip email");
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
    const t = await res.text();
    console.error("[instant-photoshopper] Resend failed", res.status, t);
    return { ok: false, error: "send_failed" };
  }
  return { ok: true };
}

export const submitInstantPhotoshopperRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof inputSchema>) => inputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const subject = "Instant Photoshopper request";
    const body = [
      data.message,
      data.attachmentUrl ? `\nAttachment: ${data.attachmentUrl}` : "",
      data.attachmentName ? `\nFile: ${data.attachmentName}` : "",
    ]
      .filter(Boolean)
      .join("");

    let ticketId: string | null = null;
    try {
      const { data: row, error } = await supabase
        .from("support_tickets")
        .insert({
          user_id: userId,
          category: "generation",
          subject,
          message: body,
          status: "open",
          priority: "normal",
          attachment_url: data.attachmentUrl ?? null,
        } as any)
        .select("id, created_at")
        .maybeSingle();
      if (error) {
        console.error("[instant-photoshopper] ticket insert", error.message);
      } else {
        ticketId = row?.id ?? null;
      }
    } catch (e) {
      console.error("[instant-photoshopper] ticket error", e);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, email")
      .eq("id", userId)
      .maybeSingle();

    const userName = profile?.display_name || "Customer";
    const userEmail = (profile?.email || "").trim();
    const supportEmail = (process.env.SUPPORT_EMAIL || "").trim() || "support@motio2edit.com";
    const adminTo =
      (process.env.ADMIN_EMAIL || "").trim() || ADMIN_EMAIL || supportEmail;
    const from = `Motio2edit <${supportEmail}>`;
    const reqId = ticketId || `ip-${Date.now()}`;

    await sendResend({
      from,
      to: adminTo,
      subject: `[Instant Photoshopper] New request ${reqId.slice(0, 8)}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <div style="background:#FF6A1A;color:#fff;padding:16px;border-radius:8px 8px 0 0">
          <h2 style="margin:0">New Instant Photoshopper request</h2>
        </div>
        <div style="padding:20px;border:1px solid #eee">
          <p><b>Request ID:</b> ${esc(reqId)}</p>
          <p><b>Customer:</b> ${esc(userName)}</p>
          <p><b>Email:</b> ${esc(userEmail || "—")}</p>
          <p><b>User ID:</b> ${esc(userId)}</p>
          <p><b>Message:</b><br/>${esc(data.message).replace(/\n/g, "<br/>")}</p>
          ${
            data.attachmentUrl
              ? `<p><b>Attachment:</b> <a href="${esc(data.attachmentUrl)}">${esc(
                  data.attachmentName || data.attachmentUrl,
                )}</a></p>`
              : ""
          }
          <p><a href="https://motio2edit.com/admin">Open admin dashboard</a></p>
        </div>
      </div>`,
    });

    if (userEmail) {
      await sendResend({
        from,
        to: userEmail,
        subject: "Your Motio2edit Photoshopper Request Has Been Received!",
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#FF6A1A;color:#fff;padding:16px;border-radius:8px 8px 0 0">
            <h2 style="margin:0">Request received</h2>
          </div>
          <div style="padding:20px;border:1px solid #eee">
            <p>Hello ${esc(userName)},</p>
            <p>Thank you for choosing Motio2edit Instant Photoshopper!</p>
            <p>We've received your editing request and are connecting you with a professional editing expert.</p>
            <p>Our team will review your requirements and contact you through your Motio2edit chat to discuss the price and editing details.</p>
            <p><b>No work will begin until you approve the quoted price.</b></p>
            <p>Thank you for choosing Motio2edit!<br/>The Motio2edit Team</p>
          </div>
        </div>`,
      });
    }

    return { ok: true as const, requestId: reqId };
  });
