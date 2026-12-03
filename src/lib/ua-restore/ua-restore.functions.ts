/**
 * Public server functions for UA guest restore (no auth middleware).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const modeSchema = z.enum(["bw", "colour"]);

function clientIpFromHeaders(h: Headers | null): string | null {
  if (!h) return null;
  const xf = h.get("x-forwarded-for") || h.get("x-real-ip");
  if (xf) return xf.split(",")[0]?.trim() || null;
  return null;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Create session + upload bytes (base64) + PayPal order. Returns approve URL. */
export const startUaRestoreCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        mode: modeSchema,
        fileBase64: z.string().min(100).max(28_000_000),
        fileName: z.string().max(200),
        contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/jpg"]),
        origin: z.string().url().max(500),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { createUaSession, markUaSessionUploaded, markUaSessionAwaitingPayment } = await import(
      "./ua-session.server"
    );
    const { uploadUaBlob } = await import("./ua-blob.server");
    const { createUaRestorePaypalOrder } = await import("./ua-paypal.server");
    const { UA_COPY } = await import("./ua-copy");
    const { UA_RESTORE_MAX_UPLOAD_BYTES } = await import("./ua-session.types");

    // Approximate size from base64
    const approxBytes = Math.floor((data.fileBase64.length * 3) / 4);
    if (approxBytes > UA_RESTORE_MAX_UPLOAD_BYTES) {
      return { ok: false as const, error: UA_COPY.error };
    }

    let ip: string | null = null;
    try {
      const mod = await import("@tanstack/react-start/server");
      const getRequest =
        (mod as { getRequest?: () => Request }).getRequest ??
        (mod as { getWebRequest?: () => Request }).getWebRequest;
      if (typeof getRequest === "function") {
        ip = clientIpFromHeaders(getRequest().headers);
      }
    } catch {
      /* ignore */
    }

    const db = await admin();
    const created = await createUaSession(db, { mode: data.mode, ip });
    if (!created.ok) {
      return { ok: false as const, error: UA_COPY.error };
    }

    const binary = Buffer.from(data.fileBase64, "base64");
    const ext =
      data.contentType.includes("png") ? "png" : data.contentType.includes("webp") ? "webp" : "jpg";
    const uploaded = await uploadUaBlob({
      sessionId: created.sessionId,
      kind: "upload",
      bytes: binary,
      contentType: data.contentType === "image/jpg" ? "image/jpeg" : data.contentType,
      ext,
    });

    await markUaSessionUploaded(db, created.sessionId, uploaded.url);

    const returnUrl = `${data.origin}/ua/vidnovyty?token=${encodeURIComponent(created.rawToken)}&paid=1`;
    const cancelUrl = `${data.origin}/ua/vidnovyty?token=${encodeURIComponent(created.rawToken)}&cancel=1`;

    const order = await createUaRestorePaypalOrder({
      sessionId: created.sessionId,
      returnUrl,
      cancelUrl,
    });

    await markUaSessionAwaitingPayment(db, created.sessionId, order.orderId);

    if (!order.approveUrl) {
      return { ok: false as const, error: UA_COPY.error };
    }

    return {
      ok: true as const,
      token: created.rawToken,
      sessionId: created.sessionId,
      orderId: order.orderId,
      approveUrl: order.approveUrl,
    };
  });

/** Poll session by raw token. Opportunistic cleanup of expired rows. */
export const getUaRestoreStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(16).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const { getUaSessionByRawToken } = await import("./ua-session.server");
    const { cleanupExpiredUaSessions } = await import("./ua-session-cleanup.server");

    // Opportunistic purge so 24h retention is not stuck waiting for daily cron only
    void cleanupExpiredUaSessions(db).catch((e) =>
      console.error("[ua-status] opportunistic cleanup", e),
    );

    const row = await getUaSessionByRawToken(db, data.token);
    if (!row) return { ok: false as const, found: false };

    const expired = new Date(row.expires_at).getTime() < Date.now();
    return {
      ok: true as const,
      found: true,
      status: row.status,
      mode: row.mode,
      uploadPath: row.upload_path,
      resultPath: row.result_path,
      expired,
      generationCount: row.generation_count,
    };
  });

/** After return from PayPal: capture order if needed, claim generation, run restore. */
export const completeUaRestoreAfterPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: z.string().min(16).max(200),
        paypalOrderId: z.string().min(5).max(64).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { UA_COPY } = await import("./ua-copy");
    const db = await admin();
    const {
      getUaSessionByRawToken,
      tryMarkUaSessionPaid,
      tryClaimUaGeneration,
      markUaSessionDone,
      markUaSessionFailed,
      markUaSessionRefunded,
    } = await import("./ua-session.server");
    const {
      captureUaPaypalOrder,
      isValidUaRestoreCapture,
      extractPaypalCaptureId,
      refundUaCapture,
      parseUaSessionIdFromCustomId,
    } = await import("./ua-paypal.server");
    const { runUaGuestRestore } = await import("./ua-guest-restore.server");

    const row = await getUaSessionByRawToken(db, data.token);
    if (!row) return { ok: false as const, error: UA_COPY.error };

    if (row.status === "done" && row.result_path) {
      return { ok: true as const, status: "done" as const, resultUrl: row.result_path };
    }

    if (row.status === "processing") {
      return { ok: true as const, status: "processing" as const };
    }

    // Capture / confirm payment if still awaiting
    if (row.status === "awaiting_payment" || row.status === "uploaded") {
      const orderId = data.paypalOrderId || row.paypal_order_id;
      if (!orderId) return { ok: false as const, error: UA_COPY.error };

      let capture: any;
      try {
        capture = await captureUaPaypalOrder(orderId);
      } catch (e) {
        console.error("[ua-complete] capture", e);
        return { ok: false as const, error: UA_COPY.error, noCharge: true };
      }

      const pu = capture?.purchase_units?.[0];
      const cap = pu?.payments?.captures?.[0];
      const amountOk = isValidUaRestoreCapture({
        amount: cap?.amount || pu?.amount,
        custom_id: pu?.custom_id,
      });
      if (!amountOk) {
        console.error("[ua-complete] amount mismatch", cap?.amount);
        return { ok: false as const, error: UA_COPY.error };
      }

      const paid = await tryMarkUaSessionPaid(db, {
        sessionId: row.id,
        paypalOrderId: orderId,
      });
      if (!paid.session) return { ok: false as const, error: UA_COPY.error };
    }

    // Claim generation slot
    const claim = await tryClaimUaGeneration(db, row.id);
    if (!claim.claimed) {
      const current = claim.session;
      if (current?.status === "done" && current.result_path) {
        return { ok: true as const, status: "done" as const, resultUrl: current.result_path };
      }
      if (current?.status === "processing") {
        return { ok: true as const, status: "processing" as const };
      }
      if (current?.generation_count && current.generation_count >= 1 && current.status !== "failed") {
        return { ok: true as const, status: current.status as string };
      }
    }

    const session = claim.session ?? row;
    if (!session.upload_path) {
      await markUaSessionFailed(db, session.id);
      return { ok: false as const, error: UA_COPY.error };
    }

    try {
      const out = await runUaGuestRestore({
        sessionId: session.id,
        imageUrl: session.upload_path,
        mode: session.mode,
      });
      await markUaSessionDone(db, session.id, out.resultUrl);
      return { ok: true as const, status: "done" as const, resultUrl: out.resultUrl };
    } catch (err) {
      console.error("[ua-complete] restore failed", err);
      await markUaSessionFailed(db, session.id);

      // Auto-refund
      const orderId = session.paypal_order_id;
      if (orderId) {
        try {
          const capture = await captureUaPaypalOrder(orderId).catch(() => null);
          const captureId = capture ? extractPaypalCaptureId(capture) : null;
          if (captureId) {
            await refundUaCapture(captureId);
            await markUaSessionRefunded(db, session.id);
            return {
              ok: false as const,
              error: UA_COPY.error,
              refunded: true as const,
              refundMessage: UA_COPY.refund,
            };
          }
          console.error("[ua-complete] MANUAL_REFUND_REQUIRED session", session.id, "order", orderId);
        } catch (re) {
          console.error("[ua-complete] MANUAL_REFUND_REQUIRED", session.id, re);
        }
      }

      return { ok: false as const, error: UA_COPY.error };
    }
  });
