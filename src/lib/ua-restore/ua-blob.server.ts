/**
 * Vercel Blob helpers for UA guest restore files.
 * Never uses Supabase Storage.
 */
import { put, del } from "@vercel/blob";

const PREFIX = "ua-restore";

export async function uploadUaBlob(opts: {
  sessionId: string;
  kind: "upload" | "result";
  bytes: ArrayBuffer | Buffer | Blob;
  contentType: string;
  ext: string;
}): Promise<{ url: string; pathname: string }> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is not configured");

  const safeExt = opts.ext.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
  const pathname = `${PREFIX}/${opts.sessionId}/${opts.kind}-${Date.now()}.${safeExt}`;

  const body =
    opts.bytes instanceof Blob
      ? opts.bytes
      : opts.bytes instanceof ArrayBuffer
        ? Buffer.from(opts.bytes)
        : opts.bytes;

  const result = await put(pathname, body, {
    access: "public",
    contentType: opts.contentType,
    token,
    addRandomSuffix: true,
  });

  return { url: result.url, pathname: result.pathname };
}

export async function deleteUaBlob(urlOrPath: string | null | undefined): Promise<boolean> {
  if (!urlOrPath) return true;
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    console.error("[ua-blob] missing BLOB_READ_WRITE_TOKEN");
    return false;
  }
  try {
    await del(urlOrPath, { token });
    return true;
  } catch (e) {
    console.error("[ua-blob] delete failed", urlOrPath.slice(0, 80), e);
    return false;
  }
}
