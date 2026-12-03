/**
 * Server-only UA restore session store.
 * Service role only. Never import from client components.
 * No Auth users, no MAU. Tokens: raw returned once; only SHA-256 hash stored.
 */
import { createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  UA_RESTORE_ABANDON_TTL_MS,
  UA_RESTORE_DONE_TTL_MS,
  UA_RESTORE_MAX_SESSIONS_PER_IP_PER_HOUR,
  type UaRestoreModeDb,
  type UaRestoreSessionRow,
  type UaRestoreStatus,
} from "./ua-session.types";

function hashToken(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function hashIp(ip: string | null | undefined): string | null {
  if (!ip || !ip.trim()) return null;
  return createHash("sha256").update(ip.trim(), "utf8").digest("hex");
}

function newRawToken(): string {
  return randomBytes(32).toString("base64url");
}

function isoIn(msFromNow: number): string {
  return new Date(Date.now() + msFromNow).toISOString();
}

type Admin = SupabaseClient;

function asRow(data: unknown): UaRestoreSessionRow {
  return data as UaRestoreSessionRow;
}

/** Count sessions for this IP in the last hour (rate limit). */
export async function countSessionsForIpHour(
  admin: Admin,
  ipHash: string | null,
): Promise<number> {
  if (!ipHash) return 0;
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await admin
    .from("ua_restore_sessions")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export type CreateUaSessionResult =
  | { ok: true; sessionId: string; rawToken: string; expiresAt: string }
  | { ok: false; reason: "rate_limited" | "db_error"; message: string };

export async function createUaSession(
  admin: Admin,
  opts: { mode: UaRestoreModeDb; ip?: string | null },
): Promise<CreateUaSessionResult> {
  const ipHash = hashIp(opts.ip);
  if (ipHash) {
    const n = await countSessionsForIpHour(admin, ipHash);
    if (n >= UA_RESTORE_MAX_SESSIONS_PER_IP_PER_HOUR) {
      return {
        ok: false,
        reason: "rate_limited",
        message: `Max ${UA_RESTORE_MAX_SESSIONS_PER_IP_PER_HOUR} sessions per hour.`,
      };
    }
  }

  const rawToken = newRawToken();
  const token_hash = hashToken(rawToken);
  const expires_at = isoIn(UA_RESTORE_ABANDON_TTL_MS);

  const { data, error } = await admin
    .from("ua_restore_sessions")
    .insert({
      token_hash,
      status: "created" satisfies UaRestoreStatus,
      mode: opts.mode,
      generation_count: 0,
      ip_hash: ipHash,
      expires_at,
    })
    .select("*")
    .single();

  if (error) {
    return { ok: false, reason: "db_error", message: error.message };
  }
  const row = asRow(data);
  return {
    ok: true,
    sessionId: row.id,
    rawToken,
    expiresAt: row.expires_at,
  };
}

export async function getUaSessionById(
  admin: Admin,
  id: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function getUaSessionByRawToken(
  admin: Admin,
  rawToken: string,
): Promise<UaRestoreSessionRow | null> {
  const token_hash = hashToken(rawToken);
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .select("*")
    .eq("token_hash", token_hash)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function getUaSessionByPaypalOrderId(
  admin: Admin,
  orderId: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .select("*")
    .eq("paypal_order_id", orderId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function markUaSessionUploaded(
  admin: Admin,
  sessionId: string,
  uploadPath: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({
      status: "uploaded" satisfies UaRestoreStatus,
      upload_path: uploadPath,
    })
    .eq("id", sessionId)
    .in("status", ["created", "uploaded"])
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function markUaSessionAwaitingPayment(
  admin: Admin,
  sessionId: string,
  paypalOrderId: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({
      status: "awaiting_payment" satisfies UaRestoreStatus,
      paypal_order_id: paypalOrderId,
    })
    .eq("id", sessionId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function tryMarkUaSessionPaid(
  admin: Admin,
  opts: { sessionId?: string; paypalOrderId: string },
): Promise<{ claimed: boolean; session: UaRestoreSessionRow | null }> {
  const orderId = opts.paypalOrderId;

  const existing = await getUaSessionByPaypalOrderId(admin, orderId);
  if (
    existing &&
    (existing.status === "paid" ||
      existing.status === "processing" ||
      existing.status === "done" ||
      existing.status === "failed")
  ) {
    return { claimed: false, session: existing };
  }

  let q = admin
    .from("ua_restore_sessions")
    .update({
      status: "paid" satisfies UaRestoreStatus,
      paid_at: new Date().toISOString(),
      paypal_order_id: orderId,
    })
    .eq("status", "awaiting_payment");

  if (opts.sessionId) q = q.eq("id", opts.sessionId);
  else q = q.eq("paypal_order_id", orderId);

  const { data, error } = await q.select("*").maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return { claimed: true, session: asRow(data) };

  const again = await getUaSessionByPaypalOrderId(admin, orderId);
  return { claimed: false, session: again };
}

/**
 * Claim one generation attempt atomically.
 * One payment allows up to UA_RESTORE_MAX_GENERATIONS (2) attempts.
 * Accepts status paid or failed (retry). Never concurrent: only one processing at a time.
 * Uses generation_count < MAX and increments by 1 in a single update.
 */
export async function tryClaimUaGeneration(
  admin: Admin,
  sessionId: string,
): Promise<{ claimed: boolean; session: UaRestoreSessionRow | null; exhausted: boolean }> {
  const { UA_RESTORE_MAX_GENERATIONS } = await import("./ua-session.types");

  const current = await getUaSessionById(admin, sessionId);
  if (!current) return { claimed: false, session: null, exhausted: false };

  if (current.generation_count >= UA_RESTORE_MAX_GENERATIONS) {
    return { claimed: false, session: current, exhausted: true };
  }
  if (current.status === "processing") {
    return { claimed: false, session: current, exhausted: false };
  }
  if (current.status === "done" && current.result_path) {
    return { claimed: false, session: current, exhausted: false };
  }
  if (current.status !== "paid" && current.status !== "failed") {
    return { claimed: false, session: current, exhausted: false };
  }

  const nextCount = current.generation_count + 1;
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({
      status: "processing" satisfies UaRestoreStatus,
      generation_count: nextCount,
    })
    .eq("id", sessionId)
    .in("status", ["paid", "failed"])
    .eq("generation_count", current.generation_count)
    .lt("generation_count", UA_RESTORE_MAX_GENERATIONS)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return { claimed: true, session: asRow(data), exhausted: false };

  const again = await getUaSessionById(admin, sessionId);
  const exhausted = !!(again && again.generation_count >= UA_RESTORE_MAX_GENERATIONS);
  return { claimed: false, session: again, exhausted };
}

export async function markUaSessionDone(
  admin: Admin,
  sessionId: string,
  resultPath: string,
): Promise<UaRestoreSessionRow | null> {
  const expires_at = isoIn(UA_RESTORE_DONE_TTL_MS);
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({
      status: "done" satisfies UaRestoreStatus,
      result_path: resultPath,
      completed_at: new Date().toISOString(),
      expires_at,
    })
    .eq("id", sessionId)
    .in("status", ["processing", "paid"])
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function markUaSessionFailed(
  admin: Admin,
  sessionId: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({ status: "failed" satisfies UaRestoreStatus })
    .eq("id", sessionId)
    .in("status", ["processing", "paid"])
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}

export async function markUaSessionRefunded(
  admin: Admin,
  sessionId: string,
): Promise<UaRestoreSessionRow | null> {
  const { data, error } = await admin
    .from("ua_restore_sessions")
    .update({ status: "refunded" satisfies UaRestoreStatus })
    .eq("id", sessionId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? asRow(data) : null;
}
