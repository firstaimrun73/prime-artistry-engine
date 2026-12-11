/**
 * Image Studio surface credits — authoritative for UI + server.
 *
 * Text→Image: 10 credits (free 40 → 4 images).
 * Image→Image edit: 25 credits.
 * Multi-image / higher tiers cost more. Multi-reference is plan-gated elsewhere.
 */

import type { StudioTier } from "@/lib/studio/studio-tier";
import type { ImageQuality } from "@/lib/quality-options";

export type ImageInputMode = "text_to_image" | "image_to_image" | "multi_image";

/** Base credits by experience × mode (product rule). */
export const IMAGE_EXPERIENCE_BASE_CREDITS: Record<
  StudioTier,
  Record<ImageInputMode, number>
> = {
  standard: {
    text_to_image: 10,
    image_to_image: 25,
    multi_image: 30,
  },
  pro: {
    text_to_image: 12,
    image_to_image: 28,
    multi_image: 35,
  },
  premium: {
    text_to_image: 15,
    image_to_image: 30,
    multi_image: 40,
  },
};

/** Plans allowed to use Ultra AI (premium) 8K path with +10 credits. */
const ULTRA_8K_PLANS = new Set(["studio", "business", "ultra"]);

export const ULTRA_8K_EXTRA_CREDITS = 10;

export function resolveImageInputMode(opts: {
  hasSourceImage: boolean;
  referenceCount?: number;
}): ImageInputMode {
  const refs = opts.referenceCount ?? 0;
  if (opts.hasSourceImage && refs > 0) return "multi_image";
  if (opts.hasSourceImage) return "image_to_image";
  return "text_to_image";
}

export type ImageExperienceCreditInput = {
  studioTier?: StudioTier | null;
  hasSourceImage: boolean;
  /** Extra reference images (not counting primary). */
  referenceCount?: number;
  imageQuality?: ImageQuality | null;
  /** User plan id (free, lite, plus, pro, studio, business). */
  plan?: string | null;
  isAdmin?: boolean;
  /** Circle instant path keeps fixed product charge. */
  circleInstant?: boolean;
  circleInstantCredits?: number;
};

export type ImageExperienceCreditResult = {
  credits: number;
  mode: ImageInputMode;
  tier: StudioTier;
  baseCredits: number;
  ultra8kSurcharge: number;
  breakdown: string;
};

/**
 * Authoritative user credit charge for an Image Studio generation.
 */
export function computeImageExperienceCredits(
  input: ImageExperienceCreditInput,
): ImageExperienceCreditResult {
  if (input.circleInstant) {
    const c = input.circleInstantCredits ?? 25;
    return {
      credits: c,
      mode: "image_to_image",
      tier: input.studioTier ?? "standard",
      baseCredits: c,
      ultra8kSurcharge: 0,
      breakdown: `Circle remove ${c}`,
    };
  }

  const tier: StudioTier = input.studioTier ?? "standard";
  const mode = resolveImageInputMode({
    hasSourceImage: input.hasSourceImage,
    referenceCount: input.referenceCount,
  });
  const base = IMAGE_EXPERIENCE_BASE_CREDITS[tier][mode];

  let ultra8k = 0;
  if (
    tier === "premium" &&
    input.imageQuality === "8k" &&
    (input.isAdmin || ULTRA_8K_PLANS.has((input.plan ?? "").toLowerCase()))
  ) {
    ultra8k = ULTRA_8K_EXTRA_CREDITS;
  }

  const total = base + ultra8k;
  const expName = tier === "premium" ? "Ultra AI" : tier === "pro" ? "Premium" : "Standard";
  const modeName =
    mode === "multi_image"
      ? "Multi-image"
      : mode === "image_to_image"
        ? "Image→Image"
        : "Text→Image";

  return {
    credits: total,
    mode,
    tier,
    baseCredits: base,
    ultra8kSurcharge: ultra8k,
    breakdown:
      ultra8k > 0
        ? `${expName} ${modeName} ${base} + 8K ${ultra8k}`
        : `${expName} ${modeName} ${base}`,
  };
}

/** Client-safe estimate (same formula as server). */
export function estimateImageStudioCredits(
  input: Omit<ImageExperienceCreditInput, "circleInstant" | "circleInstantCredits">,
): number {
  return computeImageExperienceCredits(input).credits;
}
