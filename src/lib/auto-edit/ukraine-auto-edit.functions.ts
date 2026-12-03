/**
 * Ukraine-only Maluto generation path (no login).
 * Requires valid Ukraine geo + remaining IP limit.
 * VPN / Tor / datacenter blocked by resolveUkraineGeo.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  assertUkraineAccess,
  consumeUkraineLimit,
  grantUkraineLimit,
  resolveUkraineGeo,
} from "@/lib/ukraine-maluto.server";
import { UKRAINE_MALUTO_PACKS } from "@/lib/ukraine-maluto";

const genSchema = z.object({
  imageUrl: z.string().url().max(15_000_000),
  imageQuality: z.enum(["sd", "hd"]).optional(),
});

const grantSchema = z.object({
  gens: z.number().int().positive(),
  /** Placeholder — real PayPal order/capture ID must be verified server-side */
  paypalCaptureId: z.string().min(5).max(128).optional(),
});

/**
 * Grant generations after payment.
 * TODO: verify paypalCaptureId with PayPal API before granting.
 */
export const grantUkraineMalutoPack = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => grantSchema.parse(data))
  .handler(async ({ data, request }) => {
    const headers = request.headers;
    const geo = resolveUkraineGeo(headers);

    if (!geo.isUkraine) {
      throw new Error(
        geo.blockedReason
          ? `Blocked: ${geo.blockedReason}. VPN/proxy not allowed.`
          : "Only available in Ukraine.",
      );
    }

    const pack = UKRAINE_MALUTO_PACKS.find((p) => p.gens === data.gens);
    if (!pack) throw new Error("Invalid pack");

    // SECURITY: In production, verify PayPal capture here before grant.
    // if (!data.paypalCaptureId || !(await verifyPayPalCapture(data.paypalCaptureId, pack.priceUsd))) {
    //   throw new Error("Payment not verified");
    // }

    const limit = grantUkraineLimit(geo.ip, pack.gens);
    return {
      ok: true,
      remaining: limit.remaining,
      country: geo.country,
      pack: pack.gens,
    };
  });

/**
 * Run Maluto generation for Ukraine visitor with remaining limit.
 * No Supabase auth required.
 */
export const runUkraineMalutoEdit = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => genSchema.parse(data))
  .handler(async ({ data, request }) => {
    const headers = request.headers;
    const { geo, limit } = assertUkraineAccess(headers);

    if (!limit || limit.remaining <= 0) {
      throw new Error("No generations remaining. Please purchase a pack.");
    }

    const consumed = consumeUkraineLimit(geo.ip);
    if (!consumed.ok) {
      throw new Error("No generations remaining.");
    }

    // Temporary: reuse executor only if we can call without userId.
    // Full executor currently expects authenticated profile.
    // For now return a clear message until executor is adapted.
    // Real integration must call executeStandaloneAutoEdit with a guest path.

    return {
      ok: true,
      message: "Limit consumed. Wire executeStandaloneAutoEdit guest path next.",
      remaining: consumed.remaining,
      imageUrl: data.imageUrl,
      quality: data.imageQuality ?? "hd",
      country: geo.country,
      ipHash: geo.ip.slice(0, 8) + "…",
    };
  });

/** Read current limit for UI (server truth). */
export const getUkraineMalutoStatus = createServerFn({ method: "GET" }).handler(
  async ({ request }) => {
    const geo = resolveUkraineGeo(request.headers);
    if (!geo.isUkraine) {
      return { isUkraine: false, remaining: 0, blockedReason: geo.blockedReason };
    }
    const { getUkraineLimit } = await import("@/lib/ukraine-maluto.server");
    const limit = getUkraineLimit(geo.ip);
    return {
      isUkraine: true,
      remaining: limit?.remaining ?? 0,
      blockedReason: null as string | null,
      country: geo.country,
    };
  },
);
