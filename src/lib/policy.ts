// Authoritative plan / role / ad / watermark policy.
//
// UI may read these helpers for presentation, but generation, credits,
// and download decisions must still be re-validated on the server from
// the authenticated Supabase profile (see generate.functions.ts).
// Never treat client-only React state or localStorage as authorization.

import type { PlanId } from "./plans";
import { getPlan } from "./plans";
import { isAdminEmail } from "./admin-config";

export type WatermarkMode = "none" | "primary" | "primary+secondary";

/** Plans that are considered paid (no free-tier restrictions). */
export const PAID_PLANS: readonly PlanId[] = [
  "starter",
  "pro",
  "ultra",
  // Legacy paid plans — existing subscribers must keep paid status
  "lite",
  "plus",
  "studio",
  "business",
] as const;

export function isPaidPlan(plan: string | null | undefined): boolean {
  if (!plan) return false;
  return (PAID_PLANS as readonly string[]).includes(plan);
}

export function isFreePlan(plan: string | null | undefined): boolean {
  return !isPaidPlan(plan);
}

/** Chatbot: Master Studio (business) + admin only. Server must re-check. */
export function canAccessChat(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  return opts.plan === "business";
}

/**
 * Video: all paid plans including Starter and legacy Lite. Free never.
 * Aligns product matrix; keep plans.ts video flags in sync.
 */
export function canAccessVideo(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  return isPaidPlan(opts.plan);
}

/**
 * Music: all signed-in users.
 * Free = limited (standard, song/instrumental, short prompts) via music-plan-capabilities.
 * Paid plans unlock modes, longer tracks, Premium, SFX, voiceover, video→music.
 */
export function canAccessMusic(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  return true;
}

/**
 * Maluto AI (photo restore / Auto Edit): paid plans only. Never free.
 * Server re-checks via auto-edit entitlements.
 */
export function canAccessMalutoAI(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  return isPaidPlan(opts.plan);
}

/**
 * Ads for guests (pre-login) and free signed-in users.
 * Fail closed for paid, admin, or any non-free recognized plan.
 */
export function shouldShowAds(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
  /** No session — pre-login visitors may see banner / direct-link ads. */
  isGuest?: boolean;
}): boolean {
  const admin = opts.isAdmin === true || isAdminEmail(opts.email);
  if (admin) return false;
  if (opts.isGuest === true) return true;
  if (opts.plan === "free") return true;
  return false;
}

export function getWatermarkMode(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
  keepWatermark?: boolean;
  forDownload?: boolean;
}): WatermarkMode {
  const admin = opts.isAdmin === true || isAdminEmail(opts.email);
  if (admin) return "none";
  if (isFreePlan(opts.plan)) {
    return "primary+secondary";
  }
  if (opts.keepWatermark) return "primary";
  return "none";
}

export function shouldApplyWatermark(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
  keepWatermark?: boolean;
}): boolean {
  return getWatermarkMode(opts) !== "none";
}

export function shouldApplySecondaryWatermark(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  const admin = opts.isAdmin === true || isAdminEmail(opts.email);
  if (admin) return false;
  return isFreePlan(opts.plan);
}
