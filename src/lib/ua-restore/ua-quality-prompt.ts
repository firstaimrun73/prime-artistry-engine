/**
 * Ukrainian-path-only Maluto prompt tightening.
 * Does not change the global Maluto product path.
 */
import type { GeminiAutoEditAnalysis } from "@/lib/auto-edit/gemini-analysis.types";
import type { MalutoAnalysisBundle } from "@/lib/auto-edit/maluto-stages";
import type { UaRestoreModeDb } from "./ua-session.types";

export function buildUaRestorePrompt(opts: {
  analysis: GeminiAutoEditAnalysis;
  stages: MalutoAnalysisBundle;
  mode: UaRestoreModeDb;
}): string {
  const { analysis, stages, mode } = opts;

  if (analysis.no_change && !stages.stage3.restorationNeeded && !stages.stage3.scratchLikely) {
    // Still apply a light surface pass for paid UA customers with damaged-looking photos
  }

  const base =
    stages.restorationPrompt?.trim() ||
    analysis.final_edit_prompt?.trim() ||
    "Restore this aged photograph carefully.";

  const parts: string[] = [base];

  parts.push(
    "Repair scratches, creases, tears, stains, dust, folds, cracks, and uneven photographic surfaces.",
  );
  parts.push("Recover faded areas and improve contrast and exposure naturally.");
  parts.push(
    "Preserve the person's exact identity: eye shape, nose, lips, facial proportions, age, and expression unchanged.",
  );
  parts.push("No beauty filter, no plastic skin, no excessive smoothing, no invented facial features.");
  parts.push("Keep natural film grain and fine photographic texture; do not oversharpen or create halos.");
  parts.push(
    "Output the FULL original frame and aspect ratio. Do not crop heads, faces, bodies, or important background. Contain-fit the entire photograph. Straighten only if needed; repair uneven or torn borders without cutting content.",
  );

  if (mode === "colour") {
    parts.push(
      "After restoration, apply natural colorization: realistic skin tones, period-accurate clothing and background colors, natural lighting, no oversaturation, keep composition unchanged.",
    );
  } else {
    parts.push(
      "Keep the original black-and-white or existing color appearance. Do not colorize. Only restore damage and clarity.",
    );
  }

  parts.push("Photorealistic authentic restoration, not a newly generated portrait.");

  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 3500);
}
