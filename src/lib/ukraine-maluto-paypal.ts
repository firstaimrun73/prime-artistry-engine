/**
 * PayPal integration placeholders for Ukraine Maluto packs.
 * Replace CLIENT_ID and createOrder / onApprove with real PayPal JS SDK calls
 * once merchant credentials are provided.
 */

import type { UkraineMalutoPack } from "./ukraine-maluto";

export const PAYPAL_CLIENT_ID_PLACEHOLDER = "REPLACE_WITH_YOUR_PAYPAL_CLIENT_ID";

export type UkrainePayPalOrder = {
  pack: UkraineMalutoPack;
  amountUsd: string;
  currency: "USD";
  description: string;
};

export function buildUkrainePayPalOrder(pack: UkraineMalutoPack): UkrainePayPalOrder {
  return {
    pack,
    amountUsd: pack.priceUsd.toFixed(2),
    currency: "USD",
    description: `Maluto AI — ${pack.label} (${pack.gens} generation${pack.gens > 1 ? "s" : ""})`,
  };
}

/**
 * Call this after successful PayPal capture.
 * Real implementation must verify the payment server-side before granting.
 */
export function onUkrainePayPalSuccess(pack: UkraineMalutoPack): void {
  // Client grants only for testing. Production must grant from verified webhook / capture.
  console.info("[Ukraine Maluto] Payment success placeholder", pack);
}
