/**
 * Expire + delete UA restore sessions.
 * Order: delete files FIRST, then row. If a file delete fails, keep the row for retry.
 * Batch max 100. Idempotent.
 *
 * Storage policy for later upload step:
 * - Prefer Vercel Blob (already in package.json) — paths stored as full https URLs.
 * - If Supabase Storage is used, path is "ua-restore-temp/<key>" only — never uploads/outputs history buckets.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UaRestoreSessionRow } from "./ua-session.types";

const BATCH = 100;
const SUPABASE_TEMP_BUCKET = "ua-restore-temp";

export type UaCleanupResult = {
  scanned: number;
  filesDeleted: number;
  filesFailed: number;
  rowsDeleted: number;
  rowsRetainedForRetry: number;
};

async function deleteOneFile(
  admin: SupabaseClient,
  pathOrUrl: string | null,
): Promise<{ ok: boolean }> {
  if (!pathOrUrl) return { ok: true };

  // Vercel Blob public/private URL
  if (pathOrUrl.startsWith("https://") && /blob\.vercel-storage\.com|vercel-storage\.com/i.test(pathOrUrl)) {
    try {
      const { del } = await import("@vercel/blob");
      await del(pathOrUrl);
      return { ok: true };
    } catch (e) {
      console.error("[ua-restore-cleanup] vercel blob delete failed", pathOrUrl, e);
      return { ok: false };
    }
  }

  // Supabase storage: "ua-restore-temp/path" or bare path inside that bucket
  if (pathOrUrl.startsWith(`${SUPABASE_TEMP_BUCKET}/`) || !pathOrUrl.includes("://")) {
    const objectPath = pathOrUrl.startsWith(`${SUPABASE_TEMP_BUCKET}/`)
      ? pathOrUrl.slice(SUPABASE_TEMP_BUCKET.length + 1)
      : pathOrUrl;
    try {
      const { error } = await admin.storage.from(SUPABASE_TEMP_BUCKET).remove([objectPath]);
      if (error) {
        // Not found is fine (already deleted)
        if (/not found|404/i.test(error.message)) return { ok: true };
        console.error("[ua-restore-cleanup] supabase remove failed", objectPath, error.message);
        return { ok: false };
      }
      return { ok: true };
    } catch (e) {
      console.error("[ua-restore-cleanup] supabase remove exception", objectPath, e);
      return { ok: false };
    }
  }

  // Unknown host URL (e.g. fal CDN result): cannot delete; treat as ok so row can expire.
  // Do not block cleanup on third-party provider URLs we do not control.
  if (pathOrUrl.startsWith("https://")) {
    return { ok: true };
  }

  console.warn("[ua-restore-cleanup] unknown path scheme, skipping file", pathOrUrl.slice(0, 80));
  return { ok: true };
}

async function purgeSessionFiles(
  admin: SupabaseClient,
  row: UaRestoreSessionRow,
): Promise<{ ok: boolean; deleted: number; failed: number }> {
  let deleted = 0;
  let failed = 0;
  for (const p of [row.upload_path, row.result_path]) {
    if (!p) continue;
    const r = await deleteOneFile(admin, p);
    if (r.ok) deleted += 1;
    else failed += 1;
  }
  return { ok: failed === 0, deleted, failed };
}

/**
 * Delete expired sessions (expires_at <= now).
 * Also marks non-terminal unpaid past expires_at as expired before delete attempt.
 */
export async function cleanupExpiredUaSessions(admin: SupabaseClient): Promise<UaCleanupResult> {
  const now = new Date().toISOString();
  const result: UaCleanupResult = {
    scanned: 0,
    filesDeleted: 0,
    filesFailed: 0,
    rowsDeleted: 0,
    rowsRetainedForRetry: 0,
  };

  const { data, error } = await admin
    .from("ua_restore_sessions")
    .select("*")
    .lte("expires_at", now)
    .order("expires_at", { ascending: true })
    .limit(BATCH);

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as UaRestoreSessionRow[];
  result.scanned = rows.length;

  for (const row of rows) {
    const files = await purgeSessionFiles(admin, row);
    result.filesDeleted += files.deleted;
    result.filesFailed += files.failed;

    if (!files.ok) {
      result.rowsRetainedForRetry += 1;
      continue;
    }

    // Mark expired status then delete row (or delete directly).
    const { error: delErr } = await admin.from("ua_restore_sessions").delete().eq("id", row.id);
    if (delErr) {
      console.error("[ua-restore-cleanup] row delete failed", row.id, delErr.message);
      result.rowsRetainedForRetry += 1;
    } else {
      result.rowsDeleted += 1;
    }
  }

  console.log(
    "[ua-restore-cleanup]",
    JSON.stringify({
      scanned: result.scanned,
      filesDeleted: result.filesDeleted,
      filesFailed: result.filesFailed,
      rowsDeleted: result.rowsDeleted,
      rowsRetainedForRetry: result.rowsRetainedForRetry,
    }),
  );

  return result;
}
