/**
 * Shared constants + helpers for the AI Studio composer.
 * ⚠️ Three things here must be checked against your repo (marked CONFIRM).
 */

export type Intelligence = "standard" | "premium";
export type ImageQuality = "sd" | "hd";

export const IMAGE_QUALITIES: { value: ImageQuality; label: string }[] = [
  { value: "sd", label: "SD" },
  { value: "hd", label: "HD" },
];

/** CONFIRM: replace with the real image aspect registry export if you have one. */
export const IMAGE_ASPECTS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"] as const;

/** Video: exactly these three, nothing else. */
export const VIDEO_ASPECTS = ["16:9", "9:16", "1:1"] as const;
export type VideoAspect = (typeof VIDEO_ASPECTS)[number];

export const VIDEO_DURATIONS = [5, 10] as const;
export type VideoDuration = (typeof VIDEO_DURATIONS)[number];

export const CUSTOM_ASPECT = "custom" as const;

/** Custom ratio limits (pixels-like numbers, ratio capped so it stays sensible). */
export const CUSTOM_LIMITS = { min: 64, max: 4096, maxRatio: 4 } as const;

export type ComposerSettings = {
  imageQuality: ImageQuality;
  /** a value from IMAGE_ASPECTS or "custom" */
  imageAspect: string;
  customW: string;
  customH: string;
  videoAspect: VideoAspect;
  videoDuration: VideoDuration;
};

export const DEFAULT_SETTINGS: ComposerSettings = {
  imageQuality: "hd",
  imageAspect: "1:1",
  customW: "1024",
  customH: "1024",
  videoAspect: "16:9",
  videoDuration: 5,
};

export function isCustomized(s: ComposerSettings, isVideo: boolean): boolean {
  return isVideo
    ? s.videoAspect !== DEFAULT_SETTINGS.videoAspect || s.videoDuration !== DEFAULT_SETTINGS.videoDuration
    : s.imageQuality !== DEFAULT_SETTINGS.imageQuality || s.imageAspect !== DEFAULT_SETTINGS.imageAspect;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export type CustomAspectResult = { ok: true; aspect: string } | { ok: false; error: string };

/** Validates width × height and returns a reduced "W:H" string for the payload. */
export function parseCustomAspect(wRaw: string, hRaw: string): CustomAspectResult {
  const w = Number(wRaw);
  const h = Number(hRaw);
  const { min, max, maxRatio } = CUSTOM_LIMITS;
  if (!Number.isInteger(w) || !Number.isInteger(h) || !Number.isFinite(w) || !Number.isFinite(h)) {
    return { ok: false, error: "Enter whole numbers for width and height." };
  }
  if (w < min || h < min || w > max || h > max) {
    return { ok: false, error: `Width and height must be between ${min} and ${max}.` };
  }
  if (w / h > maxRatio || h / w > maxRatio) {
    return { ok: false, error: `Ratio can't be wider or taller than ${maxRatio}:1.` };
  }
  const g = gcd(w, h);
  return { ok: true, aspect: `${w / g}:${h / g}` };
}

/**
 * CONFIRM: use your real entitlement helper here. This is the ONLY place the
 * studio decides "is this user Premium?" (Premium pill + custom aspect ratio).
 */
export const PREMIUM_PLAN_ID = "premium";
export function hasPremiumAccess(plan: string | null | undefined, isAdmin: boolean): boolean {
  return isAdmin || plan === PREMIUM_PLAN_ID;
}

/**
 * CONFIRM: route of the existing Instant Photoshopper page.
 */
export const INSTANT_PHOTOSHOPPER_ROUTE = "/editor";