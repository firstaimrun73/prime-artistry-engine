/** Shared types for UA restore sessions (no image payloads). */

export const UA_RESTORE_STATUSES = [
  "created",
  "uploaded",
  "awaiting_payment",
  "paid",
  "processing",
  "done",
  "failed",
  "refunded",
  "expired",
] as const;

export type UaRestoreStatus = (typeof UA_RESTORE_STATUSES)[number];

export const UA_RESTORE_MODES = ["bw", "colour"] as const;
export type UaRestoreModeDb = (typeof UA_RESTORE_MODES)[number];

export type UaRestoreSessionRow = {
  id: string;
  token_hash: string;
  status: UaRestoreStatus;
  mode: UaRestoreModeDb;
  upload_path: string | null;
  result_path: string | null;
  paypal_order_id: string | null;
  generation_count: number;
  ip_hash: string | null;
  created_at: string;
  paid_at: string | null;
  completed_at: string | null;
  expires_at: string;
};

/** Max guest sessions per IP hash per rolling hour (enforced in createSession). */
export const UA_RESTORE_MAX_SESSIONS_PER_IP_PER_HOUR = 5;

/**
 * One successful payment allows this many restoration *attempts*.
 * A successful result permanently ends the session (status=done).
 * Retry is allowed only when status=failed and generation_count < MAX.
 */
export const UA_RESTORE_MAX_GENERATIONS = 2;

/**
 * Unpaid / abandoned TTL from creation.
 * Daily Hobby cron + 24h expires_at ⇒ files removed within ~48h worst case.
 */
export const UA_RESTORE_ABANDON_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * After successful generation, result is eligible for cleanup after this.
 * Combined with the daily cron this supports the "within 48 hours" customer promise.
 */
export const UA_RESTORE_DONE_TTL_MS = 24 * 60 * 60 * 1000;

export const UA_RESTORE_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
