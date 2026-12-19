/**
 * Ensures videoMode is normalized and v2v passes videoUrl.
 * Idempotent; safe to run every build.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/lib/generate.functions.ts");
if (!existsSync(file)) {
  console.log("patch-video-mode: skip (no generate.functions)");
  process.exit(0);
}
let t = readFileSync(file, "utf8");
if (t.includes("videoModeNorm")) {
  console.log("patch-video-mode: already applied");
  process.exit(0);
}

const old = `        const quoteResult = quoteVideoGeneration({
          userId,
          mode: (data.videoMode as VideoGenMode) || "text-to-video",
          productMode: (data.videoProductMode as VideoProductMode) || "standard",
          resolution: (data.videoResolution as VideoResolution) || "720p",
          aspect: (data.videoAspect as VideoAspect) || "16:9",
          durationSec: duration,
          audio: !!data.videoGenerateAudio,
        });
        if (!quoteResult.ok) {
          throw new Error(quoteResult.message);
        }
        const videoQuote = quoteResult.quote;
        cost = quoteResult.displayCredits;
        if (!isAdmin && cost > 0) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          reservedVideoQuote = await reserveCreditsForQuote(
            supabaseAdmin,
            videoQuote,
            credits,
          );
          markGenerating(reservedVideoQuote);
        }

        const route = selectApprovedVideoRoute({
          mode: (data.videoMode as VideoGenMode) || "text-to-video",
          productMode: (data.videoProductMode as VideoProductMode) || "standard",
          resolution: (data.videoResolution as VideoResolution) || "720p",
          hasImage: !!data.imageUrl,
        } as any);
        const styledPrompt = applyVideoStyle(data.prompt, data.videoStyle ?? undefined);
        const step = buildVideoFromRegistry({
          route,
          prompt: styledPrompt,
          imageUrl: data.imageUrl ?? undefined,
          durationSec: duration,
          aspect: (data.videoAspect as VideoAspect) || "16:9",
          generateAudio: !!data.videoGenerateAudio,
        } as any);`;

const neu = `        // Normalize UI modes: text | image | video (and legacy *-to-video strings)
        const rawVm = String(data.videoMode || "text").toLowerCase();
        const videoModeNorm: VideoGenMode =
          rawVm === "image" || rawVm === "image-to-video" || rawVm === "i2v"
            ? "image"
            : rawVm === "video" || rawVm === "video-to-video" || rawVm === "v2v"
              ? "video"
              : "text";

        const quoteResult = quoteVideoGeneration({
          userId,
          mode: videoModeNorm,
          productMode: (data.videoProductMode as VideoProductMode) || "standard",
          resolution: (data.videoResolution as VideoResolution) || "720p",
          aspect: (data.videoAspect as VideoAspect) || "16:9",
          durationSec: duration,
          audio: !!data.videoGenerateAudio,
        });
        if (!quoteResult.ok) {
          throw new Error(quoteResult.message);
        }
        const videoQuote = quoteResult.quote;
        cost = quoteResult.displayCredits;
        if (!isAdmin && cost > 0) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          reservedVideoQuote = await reserveCreditsForQuote(
            supabaseAdmin,
            videoQuote,
            credits,
          );
          markGenerating(reservedVideoQuote);
        }

        const route = selectApprovedVideoRoute({
          mode: videoModeNorm,
          productMode: (data.videoProductMode as VideoProductMode) || "standard",
          resolution: (data.videoResolution as VideoResolution) || "720p",
          durationSec: duration,
          aspect: (data.videoAspect as VideoAspect) || "16:9",
          audio: !!data.videoGenerateAudio,
        } as any);
        if (!route) {
          throw new Error(
            videoModeNorm === "video"
              ? "Video→video is not available for this plan/settings. Try another duration or resolution."
              : videoModeNorm === "image"
                ? "Image→video is not available for this plan/settings. Try another duration or resolution."
                : "Text→video is not available for this plan/settings. Try another duration or resolution.",
          );
        }
        if (videoModeNorm === "image" && !data.imageUrl) {
          throw new Error("Upload a reference image for image→video.");
        }
        if (videoModeNorm === "video" && !data.imageUrl) {
          throw new Error("Upload a reference video for video→video.");
        }
        const styledPrompt = applyVideoStyle(data.prompt, data.videoStyle ?? undefined);
        const step = buildVideoFromRegistry({
          route,
          prompt: styledPrompt,
          imageUrl: videoModeNorm === "image" ? (data.imageUrl ?? undefined) : undefined,
          videoUrl: videoModeNorm === "video" ? (data.imageUrl ?? undefined) : undefined,
          durationSec: duration,
          aspect: (data.videoAspect as VideoAspect) || "16:9",
          resolution: (data.videoResolution as VideoResolution) || "720p",
          generateAudio: !!data.videoGenerateAudio,
          mode: videoModeNorm,
        } as any);`;

if (!t.includes(old)) {
  console.error("patch-video-mode: target block not found");
  process.exit(1);
}
t = t.replace(old, neu);
writeFileSync(file, t);
console.log("patch-video-mode: applied");
