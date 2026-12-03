/**
 * Public server functions for UA guest restore (no auth middleware).
 * Open access via /ua/vidnovyty link (Ukrainians abroad and VPN users allowed).
 * Soft geo/language banner only — no hard country block.
 * One payment → at most one successful result; one retry only after a failed generation.
 * No automatic PayPal refunds. Exhausted failures log MANUAL_SUPPORT_REVIEW_REQUIRED.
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

async function readRequestHeaders(): Promise<Headers | null> {
  try {
    const mod = await import("@tanstack/react-start/server");
    const getRequest =
      (mod as { getRequest?: () => Request }).getRequest ??
      (mod as { getWebRequest?: () => Request }).getWebRequest;
    if (typeof getRequest === "function") {
      const req = getRequest();
      if (req?.headers) return req.headers;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/**
 * Soft signal for the homepage suggestion banner.
 * Never gates the restoration page itself.
 */
export const checkUaAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { countryFromHeaders } = await import("@/lib/campaign/geo");
  const headers = await readRequestHeaders();
  const geo = headers ? countryFromHeaders(headers) : { country: null, source: "unknown" as const };
  return {
    country: geo.country,
    allowed: true as const,
    source: geo.source,
  };
});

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
    const { UA_COPY } = await import("./ua-copy");
    const { createUaSession, markUaSessionUploaded, markUaSessionAwaitingPayment } = await import(
      "./ua-session.server"
    );
    const { uploadUaBlob } = await import("./ua-blob.server");
    const { createUaRestorePaypalOrder } = await import("./ua-paypal.server");
    const { UA_RESTORE_MAX_UPLOAD_BYTES } = await import("./ua-session.types");

    const approxBytes = Math.floor((data.fileBase64.length * 3) / 4);
    if (approxBytes > UA_RESTORE_MAX_UPLOAD_BYTES) {
      return { ok: false as const, error: UA_COPY.error };
    }

    const headers = await readRequestHeaders();
    const ip = clientIpFromHeaders(headers);

    const db = await admin();
    const created = await createUaSession(db, { mode: data.mode, ip });
    if (!created.ok) {
      console.error("[ua-checkout] create session failed", created.reason);
      return { ok: false as const, error: UA_COPY.error };
    }

    let binary: Buffer;
    try {
      binary = Buffer.from(data.fileBase64, "base64");
    } catch {
      return { ok: false as const, error: UA_COPY.error };
    }

    const ext =
      data.contentType.includes("png") ? "png" : data.contentType.includes("webp") ? "webp" : "jpg";

    let uploaded: { url: string };
    try {
      uploaded = await uploadUaBlob({
        sessionId: created.sessionId,
        kind: "upload",
        bytes: binary,
        contentType: data.contentType === "image/jpg" ? "image/jpeg" : data.contentType,
        ext,
      });
    } catch (e) {
      console.error("[ua-checkout] upload failed", e instanceof Error ? e.message : "upload");
      return { ok: false as const, error: UA_COPY.error };
    }

    await markUaSessionUploaded(db, created.sessionId, uploaded.url);

    const returnUrl = `${data.origin}/ua/vidnovyty?token=${encodeURIComponent(created.rawToken)}&paid=1`;
    const cancelUrl = `${data.origin}/ua/vidnovyty?token=${encodeURIComponent(created.rawToken)}&cancel=1`;

    let order: { orderId: string; approveUrl: string | null };
    try {
      order = await createUaRestorePaypalOrder({
        sessionId: created.sessionId,
        returnUrl,
        cancelUrl,
      });
    } catch (e) {
      console.error("[ua-checkout] paypal order failed", e instanceof Error ? e.message : "paypal");
      return { ok: false as const, error: UA_COPY.error };
    }

    await markUaSessionAwaitingPayment(db, created.sessionId, order.orderId);

    if (!order.approveUrl) {
      console.error("[ua-checkout] missing approveUrl orderId=", order.orderId);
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

export const getUaRestoreStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(16).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const { getUaSessionByRawToken } = await import("./ua-session.server");
    const { cleanupExpiredUaSessions } = await import("./ua-session-cleanup.server");
    const { UA_RESTORE_MAX_GENERATIONS } = await import("./ua-session.types");

    void cleanupExpiredUaSessions(db).catch((e) =>
      console.error("[ua-status] opportunistic cleanup", e instanceof Error ? e.message : "cleanup"),
    );

    const row = await getUaSessionByRawToken(db, data.token);
    if (!row) return { ok: false as const, found: false };

    const expired = new Date(row.expires_at).getTime() < Date.now();
    const attemptsLeft = Math.max(0, UA_RESTORE_MAX_GENERATIONS - row.generation_count);
    return {
      ok: true as const,
      found: true,
      status: row.status,
      mode: row.mode,
      uploadPath: row.upload_path,
      resultPath: row.result_path,
      expired,
      generationCount: row.generation_count,
      attemptsLeft,
      // Retry only after a failed generation, never after success.
      canRetry: row.status === "failed" && attemptsLeft > 0,
    };
  });

/** After PayPal return OR retry. NO automatic refund on failure. */
export const completeUaRestoreAfterPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: z.string().min(16).max(200),
        paypalOrderId: z.string().min(5).max(64).optional(),
        retry: z.boolean().optional(),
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
    } = await import("./ua-session.server");
    const { captureUaPaypalOrder, isValidUaRestoreCapture } = await import("./ua-paypal.server");
    const { runUaGuestRestore } = await import("./ua-guest-restore.server");
    const { UA_RESTORE_MAX_GENERATIONS } = await import("./ua-session.types");

    const row = await getUaSessionByRawToken(db, data.token);
    if (!row) return { ok: false as const, error: UA_COPY.error };

    // One successful result permanently ends generation for this payment.
    if (row.status === "done" && row.result_path) {
      return { ok: true as const, status: "done" as const, resultUrl: row.result_path };
    }

    if (row.status === "processing") {
      return { ok: true as const, status: "processing" as const };
    }

    // Capture payment only when still awaiting payment.
    if (row.status === "awaiting_payment" || row.status === "uploaded") {
      const orderId = data.paypalOrderId || row.paypal_order_id;
      if (!orderId) return { ok: false as const, error: UA_COPY.error };

      let capture: any;
      try {
        capture = await captureUaPaypalOrder(orderId);
      } catch (e) {
        console.error("[ua-complete] capture", e instanceof Error ? e.message : "capture");
        return { ok: false as const, error: UA_COPY.error, noCharge: true };
      }

      const pu = capture?.purchase_units?.[0];
      const cap = pu?.payments?.captures?.[0];
      const amountOk = isValidUaRestoreCapture({
        amount: cap?.amount || pu?.amount,
        custom_id: pu?.custom_id,
      });
      if (!amountOk) {
        console.error("[ua-complete] amount mismatch", {
          currency: cap?.amount?.currency_code,
          value: cap?.amount?.value,
        });
        return { ok: false as const, error: UA_COPY.error };
      }

      const paid = await tryMarkUaSessionPaid(db, {
        sessionId: row.id,
        paypalOrderId: orderId,
      });
      if (!paid.session) return { ok: false as const, error: UA_COPY.error };
    }

    // Atomic claim: only paid|failed with generation_count < MAX.
    // Status "done" is never claimable → blocks second success.
    const claim = await tryClaimUaGeneration(db, row.id);
    if (!claim.claimed) {
      const current = claim.session;
      if (current?.status === "done" && current.result_path) {
        return { ok: true as const, status: "done" as const, resultUrl: current.result_path };
      }
      if (current?.status === "processing") {
        return { ok: true as const, status: "processing" as const };
      }
      if (claim.exhausted || (current && current.generation_count >= UA_RESTORE_MAX_GENERATIONS)) {
        console.error(
          "[ua-complete] MANUAL_SUPPORT_REVIEW_REQUIRED",
          JSON.stringify({
            event: "MANUAL_SUPPORT_REVIEW_REQUIRED",
            sessionId: current?.id ?? row.id,
            paypalOrderId: current?.paypal_order_id ?? row.paypal_order_id,
            generationCount: current?.generation_count ?? row.generation_count,
            status: current?.status ?? row.status,
            reason: "attempts_exhausted_no_success",
          }),
        );
        return {
          ok: false as const,
          error: UA_COPY.failed_final,
          status: "failed" as const,
          exhausted: true as const,
        };
      }
      if (current?.status === "failed") {
        return {
          ok: false as const,
          error: UA_COPY.error,
          status: "failed" as const,
          canRetry: current.generation_count < UA_RESTORE_MAX_GENERATIONS,
        };
      }
      return { ok: false as const, error: UA_COPY.error };
    }

    const session = claim.session!;
    if (!session.upload_path) {
      await markUaSessionFailed(db, session.id);
      const canRetry = session.generation_count < UA_RESTORE_MAX_GENERATIONS;
      if (!canRetry) {
        console.error(
          "[ua-complete] MANUAL_SUPPORT_REVIEW_REQUIRED",
          JSON.stringify({
            event: "MANUAL_SUPPORT_REVIEW_REQUIRED",
            sessionId: session.id,
            paypalOrderId: session.paypal_order_id,
            generationCount: session.generation_count,
            reason: "missing_upload_exhausted",
          }),
        );
      }
      return {
        ok: false as const,
        error: canRetry ? UA_COPY.error : UA_COPY.failed_final,
        canRetry,
        exhausted: !canRetry,
      };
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
      console.error(
        "[ua-complete] restore failed",
        err instanceof Error ? err.message : "restore",
        "sessionId=",
        session.id,
        "attempt=",
        session.generation_count,
      );
      await markUaSessionFailed(db, session.id);
      const attemptsLeft = UA_RESTORE_MAX_GENERATIONS - session.generation_count;
      if (attemptsLeft > 0) {
        return {
          ok: false as const,
          error: UA_COPY.error,
          canRetry: true as const,
          attemptsLeft,
          retryMessage: UA_COPY.retry_note,
        };
      }
      // Both attempts failed — no auto refund. Operator must review PayPal manually.
      console.error(
        "[ua-complete] MANUAL_SUPPORT_REVIEW_REQUIRED",
        JSON.stringify({
          event: "MANUAL_SUPPORT_REVIEW_REQUIRED",
          sessionId: session.id,
          paypalOrderId: session.paypal_order_id,
          generationCount: session.generation_count,
          status: "failed",
          reason: "both_attempts_failed",
        }),
      );
      return {
        ok: false as const,
        error: UA_COPY.failed_final,
        exhausted: true as const,
      };
    }
  });
