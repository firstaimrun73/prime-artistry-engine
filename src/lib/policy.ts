/**
 * Entitlement / plan gates for Motio2edit.
 * Server must re-check the same rules — client gates are UX only.
 */

import { isAdminEmail } from "@/lib/admin-config";

export type WatermarkMode = "none" | "primary" | "primary+secondary";

const PAID_PLANS = [
  "starter",
  "lite",
  "plus",
  "pro",
  "premium_studio",
  "studio",
  "business",
  "ultra",
  "creator",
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
 * Video UI: visible to everyone (guest preview + free) so users can explore and buy credits.
 * Actual generation still requires credits / plan checks on the server.
 */
export function canAccessVideo(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  // Show Video Studio UI to all signed-in users (free included).
  // Server-side generation remains credit/plan gated.
  return true;
}

/**
 * Music: paid plans only (same gate as Video historically).
 * Free users see lock and are routed to pricing.
 * Image Studio + Circle 2edit (remove) remain free.
 */
export function canAccessMusic(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  return isPaidPlan(opts.plan);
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
 * 3D Studio generation: Plus ($9.99) and higher plans only.
 * Starter ($4.99 / 350 credits) and free are locked — COGS protection.
 * Import/preview of user models is allowed in the UI; generation is server-gated.
 * Server must re-check.
 */
export function canAccess3D(opts: {
  plan: string | null | undefined;
  email?: string | null | undefined;
  isAdmin?: boolean;
}): boolean {
  if (opts.isAdmin === true || isAdminEmail(opts.email)) return true;
  const plan = opts.plan || "free";
  // Explicit lock list: free + starter (and aliases)
  if (!plan || plan === "free" || plan === "starter" || plan === "lite") return false;
  // plus, pro, premium_studio, studio, business, ultra, creator
  return isPaidPlan(plan) && plan !== "starter" && plan !== "lite";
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
  // Unknown / missing plan treated as free for ads
  if (!opts.plan) return true;
  // Any recognized paid plan: no ads
  if (isPaidPlan(opts.plan)) return false;
  return true;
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
  // Watermarkless photo edits for all users (product decision).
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
  keepWatermark?: boolean;
}): boolean {
  return getWatermarkMode(opts) === "primary+secondary";
}
