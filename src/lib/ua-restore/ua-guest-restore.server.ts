/**
 * Guest Maluto restore (no login, no profile credits).
 * Uses fal vision + flux-kontext-lora with UA quality prompts.
 */
import { analyzeImageWithGemini } from "@/lib/auto-edit/fal-vision.server";
import { buildMalutoStages } from "@/lib/auto-edit/maluto-stages";
import { AUTO_EDIT_FAL_MODEL } from "@/lib/auto-edit/constants";
import { buildUaRestorePrompt } from "./ua-quality-prompt";
import { uploadUaBlob } from "./ua-blob.server";
import type { UaRestoreModeDb } from "./ua-session.types";

const FAL_QUEUE = "https://queue.fal.run/";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function runKontextOnce(opts: {
  imageUrl: string;
  prompt: string;
  falKey: string;
}): Promise<{ outputUrl: string }> {
  const headers = {
    Authorization: `Key ${opts.falKey}`,
    "Content-Type": "application/json",
  };
  // Higher steps for UA path — authentic restoration quality
  const body = {
    prompt: opts.prompt,
    image_url: opts.imageUrl,
    num_inference_steps: 32,
    guidance_scale: 2.5,
    num_images: 1,
    enable_safety_checker: true,
    output_format: "jpeg",
    acceleration: "none",
    resolution_mode: "match_input",
  };

  const submit = await fetch(`${FAL_QUEUE}${AUTO_EDIT_FAL_MODEL}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!submit.ok) {
    const txt = await submit.text();
    throw new Error(`Restore failed (${submit.status}): ${txt.slice(0, 160)}`);
  }
  const { status_url, response_url } = (await submit.json()) as {
    status_url: string;
    response_url: string;
  };
  const deadline = Date.now() + 170_000;
  let delay = 1200;
  let last = "";
  while (Date.now() < deadline) {
    await sleep(delay);
    const st = await fetch(status_url, { headers });
    if (!st.ok) throw new Error(`Restore status failed (${st.status})`);
    const sj = (await st.json()) as { status?: string };
    last = sj.status ?? "";
    if (last === "COMPLETED") break;
    if (last === "FAILED" || last === "ERROR") {
      throw new Error("Restore job failed");
    }
    delay = Math.min(delay + 400, 4000);
  }
  if (last !== "COMPLETED") throw new Error("Restore timed out");
  const res = await fetch(response_url, { headers });
  if (!res.ok) throw new Error(`Restore result failed (${res.status})`);
  const result = (await res.json()) as {
    images?: { url?: string }[];
    image?: { url?: string };
  };
  const url = result.images?.[0]?.url ?? result.image?.url;
  if (!url?.startsWith("https://")) throw new Error("Restore returned no image");
  return { outputUrl: url };
}

/** Re-encode provider JPEG to high-quality JPEG via fetch + blob put (no heavy sharp dependency path). */
async function persistResultJpeg(opts: {
  sessionId: string;
  sourceUrl: string;
}): Promise<string> {
  const res = await fetch(opts.sourceUrl);
  if (!res.ok) throw new Error("Could not fetch restored image");
  const buf = await res.arrayBuffer();
  const up = await uploadUaBlob({
    sessionId: opts.sessionId,
    kind: "result",
    bytes: buf,
    contentType: "image/jpeg",
    ext: "jpg",
  });
  return up.url;
}

export async function runUaGuestRestore(opts: {
  sessionId: string;
  imageUrl: string;
  mode: UaRestoreModeDb;
}): Promise<{ resultUrl: string }> {
  const falKey = process.env.FAL_API_KEY;
  if (!falKey) throw new Error("AI service unavailable");

  const analysis = await analyzeImageWithGemini(opts.imageUrl);
  const stages = buildMalutoStages(analysis);
  const prompt = buildUaRestorePrompt({
    analysis,
    stages,
    mode: opts.mode,
  });
  if (!prompt.trim()) {
    // Still return original as result (no defects) — customer paid, give them the file
    const stored = await persistResultJpeg({
      sessionId: opts.sessionId,
      sourceUrl: opts.imageUrl,
    });
    return { resultUrl: stored };
  }

  const gen = await runKontextOnce({
    imageUrl: opts.imageUrl,
    prompt,
    falKey,
  });

  const stored = await persistResultJpeg({
    sessionId: opts.sessionId,
    sourceUrl: gen.outputUrl,
  });
  return { resultUrl: stored };
}
