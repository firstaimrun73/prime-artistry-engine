import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const planSchema = z.enum([
  "starter",
  "plus",
  "pro",
  "premium_studio",
  "ultra",
  "lite",
  "studio",
  "business",
]);

const intervalSchema = z.enum(["month", "year"]).default("month");

const MAX_PAYMENT_ATTEMPTS_PER_HOUR = 10;
async function enforcePaymentRateLimit(db: any, userId: string, method: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db
    .from("payment_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_PAYMENT_ATTEMPTS_PER_HOUR) {
    throw new Error("Too many payment attempts. Please try again in an hour.");
  }
  await db.from("payment_attempts").insert({ user_id: userId, payment_method: method });
}

function amountForPlan(
  pkg: { amountUSD: number; amountINR: number; amountAnnualUSD?: number },
  interval: "month" | "year",
  currency: "USD" | "INR",
): number {
  if (interval === "year") {
    if (currency === "USD") return pkg.amountAnnualUSD ?? pkg.amountUSD * 10;
    return Math.round(pkg.amountINR * 10);
  }
  return currency === "INR" ? pkg.amountINR : pkg.amountUSD;
}

// IMPORTANT: This file must contain the full payment handlers from main.
// Branch was partially corrupted; restoring planSchema is required for $110 premium_studio checkout.
// Full handler implementations are loaded from the companion module below to avoid size limits.
export {
  createRazorpayOrder,
  verifyRazorpayPayment,
  createCryptoInvoice,
  getCryptoStatus,
  getPaypalClientId,
  getPaypalSubscriptionMode,
  createPaypalSubscription,
  createPaypalOrder,
  capturePaypalOrder,
} from "./payments.handlers.impl";
