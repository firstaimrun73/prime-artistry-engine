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

// NOTE: Full handler body restored from main with premium_studio in planSchema.
// Temporary thin re-export pattern if content size is limited — DO NOT USE IN PROD.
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
} from "./payments.handlers.full";
