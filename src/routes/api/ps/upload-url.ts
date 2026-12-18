/**
 * POST /api/ps/upload-url — presigned PUT for motio2edit-photoshopper bucket.
 */
import { createAPIFileRoute } from "@tanstack/react-start/api";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const APIRoute = createAPIFileRoute("/api/ps/upload-url")({
  POST: async ({ request }) => {
    try {
      const body = await request.json().catch(() => ({}));
      const name = String(body.name || "file").replace(/[^\w.-]+/g, "_").slice(0, 180);
      const size = Number(body.size) || 0;
      const mime = String(body.mime || "application/octet-stream");

      if (!(size > 0 && size <= 500 * 1024 * 1024)) {
        return Response.json({ error: "Max 500 MB" }, { status: 400 });
      }
      if (!/^(image|video)\//.test(mime) && !/\.(psd|zip)$/i.test(name)) {
        return Response.json({ error: "Image, video, PSD or ZIP only" }, { status: 400 });
      }

      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
      const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
      const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
      const bucket =
        process.env.PS_R2_BUCKET_NAME ||
        process.env.CLOUDFLARE_R2_BUCKET_NAME ||
        "";

      if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
        return Response.json({ error: "Storage not configured" }, { status: 503 });
      }

      const key = `uploads/${crypto.randomUUID()}/${name}`;
      const client = new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      });
      const cmd = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: mime,
      });
      const url = await getSignedUrl(client, cmd, { expiresIn: 3600 });
      return Response.json({ url, key });
    } catch (e: any) {
      console.error("[api/ps/upload-url]", e);
      return Response.json({ error: e?.message || "Server error" }, { status: 500 });
    }
  },
});
