/**
 * Process lifecycle_email_queue (plan / credit / history account notices).
 *
 * Auth: Authorization: Bearer <CRON_SECRET> only.
 * Schedule: daily 30 22 * * * UTC (03:30 IST) — Hobby-safe.
 *
 * Behaviour:
 * - Select sent_at IS NULL AND attempts < 5, oldest first, limit 50
 * - Claim with claimed_at (15 min stale reclaim)
 * - Skip suppressed_emails
 * - Send via existing Resend helper (account notices; no marketing unsubscribe)
 * - Success: sent_at = now() + email_send_log
 * - Failure: attempts++, last_error (short), claimed_at = NULL
 * - Rate-limit from Resend: stop run early, do NOT mark rows failed
 * - ?dry_run=1 → claim nothing, send nothing, return what would be sent
 *
 * Never logs emails, keys, or full rows. Server-only.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { buildLifecycleEmail } from "@/emails/lifecycle-templates";
import { sendTemplateEmail } from "@/emails/send";

const MAX_PER_RUN = 50;
const CLAIM_STALE_MS = 15 * 60 * 1000;
const SEND_DELAY_MS = 120; // sequential, stay under 10 req/s

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET || "";
  if (!secret) return false;
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  return Boolean(token && token === secret);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export const Route = createFileRoute("/api/cron/lifecycle-emails")({
  server: {
    handlers: {
      GET: async ({ request }) => handle(request),
      POST: async ({ request }) => handle(request),
    },
  },
});

async function handle(request: Request): Promise<Response> {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dry_run") === "1" || url.searchParams.get("dry_run") === "true";

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Missing Supabase env" }, { status: 500 });
  }

  const db = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // Candidate rows
    const { data: candidates, error: selErr } = await db
      .from("lifecycle_email_queue")
      .select("id, user_id, email, kind, period_ref, payload, attempts, claimed_at, created_at")
      .is("sent_at", null)
      .lt("attempts", 5)
      .order("created_at", { ascending: true })
      .limit(MAX_PER_RUN);

    if (selErr) {
      console.error("[cron/lifecycle-emails] select failed");
      return Response.json({ error: "select failed" }, { status: 500 });
    }

    const rows = candidates || [];
    if (rows.length === 0) {
      return Response.json({
        ok: true,
        dryRun,
        processed: 0,
        sent: 0,
        failed: 0,
        skipped: 0,
        rateLimited: false,
        at: new Date().toISOString(),
      });
    }

    // Load display names for the user_ids we need
    const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
    const nameByUser = new Map<string, string | null>();
    if (userIds.length > 0) {
      const { data: profiles } = await db
        .from("profiles")
        .select("id, display_name")
        .in("id", userIds);
      for (const p of profiles || []) {
        nameByUser.set(p.id, p.display_name ?? null);
      }
    }

    // Suppressed set (read-only)
    const emails = [...new Set(rows.map((r) => (r.email || "").toLowerCase()).filter(Boolean))];
    const suppressed = new Set<string>();
    if (emails.length > 0) {
      const { data: sup } = await db
        .from("suppressed_emails")
        .select("email")
        .in("email", emails);
      for (const s of sup || []) {
        if (s.email) suppressed.add(String(s.email).toLowerCase());
      }
    }

    let sent = 0;
    let failed = 0;
    let skipped = 0;
    let rateLimited = false;
    const dryWouldSend: Array<{ id: string; kind: string; emailMasked: string }> = [];

    const now = new Date();
    const staleBefore = new Date(now.getTime() - CLAIM_STALE_MS).toISOString();

    for (const row of rows) {
      if (rateLimited) break;

      const to = (row.email || "").trim();
      if (!to) {
        skipped++;
        continue;
      }

      if (suppressed.has(to.toLowerCase())) {
        // Mark as sent so we never retry a suppressed address for this row
        if (!dryRun) {
          await db
            .from("lifecycle_email_queue")
            .update({ sent_at: now.toISOString(), last_error: "suppressed" })
            .eq("id", row.id)
            .is("sent_at", null);
          await db.from("email_send_log").insert({
            message_id: crypto.randomUUID(),
            template_name: `lifecycle_${row.kind}`,
            recipient_email: to,
            status: "skipped",
            error_message: "suppressed",
          });
        }
        skipped++;
        continue;
      }

      const payload = (row.payload && typeof row.payload === "object" ? row.payload : {}) as Record<
        string,
        unknown
      >;
      const displayName = nameByUser.get(row.user_id) ?? null;
      const built = buildLifecycleEmail(row.kind, displayName, payload);

      if (!built) {
        if (!dryRun) {
          await db
            .from("lifecycle_email_queue")
            .update({
              attempts: (row.attempts ?? 0) + 1,
              last_error: "unknown_kind",
              claimed_at: null,
            })
            .eq("id", row.id)
            .is("sent_at", null);
        }
        failed++;
        continue;
      }

      if (dryRun) {
        dryWouldSend.push({
          id: row.id,
          kind: row.kind,
          emailMasked: to.replace(/(.{2}).+(@.+)/, "$1***$2"),
        });
        sent++;
        continue;
      }

      // Claim
      let claimQ = db
        .from("lifecycle_email_queue")
        .update({ claimed_at: now.toISOString() })
        .eq("id", row.id)
        .is("sent_at", null);

      if (row.claimed_at) {
        // only reclaim if stale
        claimQ = claimQ.lte("claimed_at", staleBefore);
      } else {
        claimQ = claimQ.is("claimed_at", null);
      }

      const { data: claimed, error: claimErr } = await claimQ.select("id");
      if (claimErr || !claimed || claimed.length === 0) {
        skipped++;
        continue;
      }

      const idempotencyKey = `lifecycle-${row.id}`;
      const send = await sendTemplateEmail(to, built, {
        marketing: false,
        idempotencyKey,
      });

      if (send.ok) {
        await db
          .from("lifecycle_email_queue")
          .update({ sent_at: new Date().toISOString(), last_error: null })
          .eq("id", row.id)
          .is("sent_at", null);

        await db.from("email_send_log").insert({
          message_id: send.id || crypto.randomUUID(),
          template_name: `lifecycle_${row.kind}`,
          recipient_email: to,
          status: "sent",
          error_message: null,
        });
        sent++;
      } else {
        const errMsg = (send.error || "send_failed").slice(0, 200);
        const isRate =
          /rate.?limit|429|quota|too many/i.test(errMsg) ||
          errMsg.toLowerCase().includes("daily_quota") ||
          errMsg.toLowerCase().includes("monthly_quota");

        if (isRate) {
          // Leave row for next run — do not increment attempts
          await db
            .from("lifecycle_email_queue")
            .update({ claimed_at: null })
            .eq("id", row.id);
          rateLimited = true;
          break;
        }

        const nextAttempts = (row.attempts ?? 0) + 1;
        await db
          .from("lifecycle_email_queue")
          .update({
            attempts: nextAttempts,
            last_error: errMsg,
            claimed_at: null,
          })
          .eq("id", row.id)
          .is("sent_at", null);

        if (nextAttempts >= 5) {
          await db.from("email_send_log").insert({
            message_id: crypto.randomUUID(),
            template_name: `lifecycle_${row.kind}`,
            recipient_email: to,
            status: "failed",
            error_message: errMsg.slice(0, 500),
          });
        }
        failed++;
      }

      await sleep(SEND_DELAY_MS);
    }

    return Response.json({
      ok: true,
      dryRun,
      processed: rows.length,
      sent,
      failed,
      skipped,
      rateLimited,
      ...(dryRun ? { wouldSend: dryWouldSend } : {}),
      at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[cron/lifecycle-emails] unexpected error");
    return Response.json(
      { ok: false, error: e instanceof Error ? e.message : "internal" },
      { status: 500 },
    );
  }
}
