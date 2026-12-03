/**
 * Ukraine-only Maluto generation + PayPal one-time packs (no login).
 * Geo + VPN signals enforced server-side. Limits keyed by IP.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  assertUkraineAccess,
  consumeUkraineLimit,
  grantUkraineLimit,
  resolveUkraineGeo,
  getUkraineLimit,
} from "@/lib/ukraine-maluto.server";
import { UKRAINE_MALUTO_PACKS } from "@/lib/ukraine-maluto";
import {
  createPaypalOrder,
  capturePaypalOrder,
  extractPaypalCaptureId,
} from "@/lib/payments.server";

const genSchema = z.object({
  imageUrl: z.string().url().max(15_000_000),
  imageQuality: z.enum(["sd", "hd"]).optional(),
});

const createOrderSchema = z.object({
  gens: z.number().int().positive(),
});

const captureSchema = z.object({
  gens: z.number().int().positive(),
  orderId: z.string().min(5).max(128),
});

/** Create PayPal order for a Ukraine pack. */
export const createUkraineMalutoPaypalOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createOrderSchema.parse(data))
  .handler(async ({ data, request }) => {
    const geo = resolveUkraineGeo(request.headers);
    if (!geo.isUkraine) {
      throw new Error(
        geo.blockedReason
          ? `Blocked: ${geo.blockedReason}. VPN/proxy not allowed.`
          : "Only available in Ukraine.",
      );
    }

    const pack = UKRAINE_MALUTO_PACKS.find((p) => p.gens === data.gens);
    if (!pack) throw new Error("Invalid pack");

    const referenceId = `ua-maluto-${geo.ip.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24)}-${pack.gens}-${Date.now()}`;
    const order = await createPaypalOrder({
      amountUSD: pack.priceUsd,
      referenceId,
      description: `Maluto AI UA — ${pack.label}`,
    });

    return {
      orderId: order.id,
      status: order.status,
      gens: pack.gens,
      amountUsd: pack.priceUsd,
      clientId: process.env.PAYPAL_CLIENT_ID || "",
    };
  });

/** Capture PayPal order then grant generations to this IP. */
export const captureUkraineMalutoPaypalOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => captureSchema.parse(data))
  .handler(async ({ data, request }) => {
    const geo = resolveUkraineGeo(request.headers);
    if (!geo.isUkraine) {
      throw new Error(
        geo.blockedReason
          ? `Blocked: ${geo.blockedReason}. VPN/proxy not allowed.`
          : "Only available in Ukraine.",
      );
    }

    const pack = UKRAINE_MALUTO_PACKS.find((p) => p.gens === data.gens);
    if (!pack) throw new Error("Invalid pack");

    const captured = await capturePaypalOrder(data.orderId);
    const status = String(captured?.status || "").toUpperCase();
    if (status !== "COMPLETED" && status !== "APPROVED") {
      // Some captures return COMPLETED on the capture resource
      const capId = extractPaypalCaptureId(captured);
      if (!capId && status !== "COMPLETED") {
        throw new Error(`Payment not completed (${status || "unknown"})`);
      }
    }

    const limit = grantUkraineLimit(geo.ip, pack.gens);
    return {
      ok: true,
      remaining: limit.remaining,
      gens: pack.gens,
      captureId: extractPaypalCaptureId(captured),
      country: geo.country,
    };
  });

/** Legacy grant without payment — disabled in production path. */
export const grantUkraineMalutoPack = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ gens: z.number().int().positive(), paypalCaptureId: z.string().optional() }).parse(data),
  )
  .handler(async () => {
    throw new Error("Use createUkraineMalutoPaypalOrder + captureUkraineMalutoPaypalOrder");
  });

/** Run Maluto for Ukraine visitor with remaining limit (no login). */
export const runUkraineMalutoEdit = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => genSchema.parse(data))
  .handler(async ({ data, request }) => {
    const { geo, limit } = assertUkraineAccess(request.headers);

    if (!limit || limit.remaining <= 0) {
      throw new Error("No generations remaining. Please purchase a pack.");
    }

    const consumed = consumeUkraineLimit(geo.ip);
    if (!consumed.ok) {
      throw new Error("No generations remaining.");
    }

    // Guest generation path still needs executor without requireSupabaseAuth.
    // Consume limit only after successful generation in the next iteration.
    // For safety we already consumed; refund on failure below if executor fails.
    try {
      // Placeholder until executeStandaloneAutoEdit supports guest mode
      return {
        ok: true,
        message: "Limit reserved. Guest executor wiring next.",
        remaining: consumed.remaining,
        imageUrl: data.imageUrl,
        quality: data.imageQuality ?? "hd",
        country: geo.country,
      };
    } catch (err) {
      // Refund limit on failure
      grantUkraineLimit(geo.ip, 1);
      throw err;
    }
  });

/** Read current limit for UI (server truth). */
export const getUkraineMalutoStatus = createServerFn({ method: "GET" }).handler(
  async ({ request }) => {
    const geo = resolveUkraineGeo(request.headers);
    if (!geo.isUkraine) {
      return {
        isUkraine: false,
        remaining: 0,
        blockedReason: geo.blockedReason,
        country: geo.country,
      };
    }
    const limit = getUkraineLimit(geo.ip);
    return {
      isUkraine: true,
      remaining: limit?.remaining ?? 0,
      blockedReason: null as string | null,
      country: geo.country,
    };
  },
);
