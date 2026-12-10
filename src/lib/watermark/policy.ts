import type { WatermarkMode, WatermarkPolicy } from "./types";
import { FINALIZED_PATH_MARKER, FINALIZED_VIDEO_MARKER } from "./types";

export type ResolvePolicyInput = {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
  keepWatermark?: boolean;
  sourceUrl?: string | null;
  alreadyFinalizedHint?: boolean;
  /** Client session after opt-in Sponsored unlock (free users only). */
  sponsorUnlock?: boolean;
};

/**
 * Watermark entitlement — Motio2edit visual watermark disabled site-wide.
 * All plans receive clean exports (mode: none). keepWatermark is ignored.
 */
export function resolveWatermarkPolicy(input: ResolvePolicyInput): WatermarkPolicy {
  const url = input.sourceUrl ?? "";
  const alreadyFinalized =
    input.alreadyFinalizedHint === true ||
    url.includes(FINALIZED_PATH_MARKER) ||
    url.includes(FINALIZED_VIDEO_MARKER);

  return {
    mode: "none",
    primary: false,
    secondary: false,
    alreadyFinalized,
    reason: "watermark_disabled_sitewide",
  };
}

export function policyRequiresStamp(mode: WatermarkMode): boolean {
  return mode !== "none";
}
