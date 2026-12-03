/**
 * PayPal one-time $0.99 USD order for UA guest restore.
 * Reuses payments.server helpers. Amount is server-fixed.
 */
import {
  createPaypalOrder,
  capturePaypalOrder,
  extractPaypalCaptureId,
  refundPaypalCapture,
} from "@/lib/payments.server";
import { UA_RESTORE_CURRENCY, UA_RESTORE_PRICE_USD, UA_RESTORE_PRODUCT } from "./ua-constants";

export async function createUaRestorePaypalOrder(opts: {
  sessionId: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{ orderId: string; approveUrl: string | null }> {
  const order = await createPaypalOrder({
    amountUSD: UA_RESTORE_PRICE_USD,
    referenceId: `ua_restore:${opts.sessionId}`,
    description: "Motio2edit — one photo restore (UA)",
  });

  // Capture intent orders need payer-action link from a second call with application_context.
  // createPaypalOrder only creates the order; we add approve URL via Orders API expand.
  const token = await paypalToken();
  const detail = await fetch(
    `${paypalBase()}/v2/checkout/orders/${order.id}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  let approveUrl: string | null = null;
  if (detail.ok) {
    const json = (await detail.json()) as {
      links?: { rel: string; href: string }[];
    };
    approveUrl = json.links?.find((l) => l.rel === "approve" || l.rel === "payer-action")?.href ?? null;
  }

  // If no approve link (common without application_context), recreate with full body.
  if (!approveUrl) {
    const full = await createOrderWithReturn({
      sessionId: opts.sessionId,
      returnUrl: opts.returnUrl,
      cancelUrl: opts.cancelUrl,
    });
    return full;
  }

  return { orderId: order.id, approveUrl };
}

async function createOrderWithReturn(opts: {
  sessionId: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{ orderId: string; approveUrl: string | null }> {
  const token = await paypalToken();
  const res = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: opts.sessionId,
          custom_id: `ua_restore:${opts.sessionId}`,
          description: "Motio2edit — one photo restore (UA)",
          amount: {
            currency_code: UA_RESTORE_CURRENCY,
            value: UA_RESTORE_PRICE_USD.toFixed(2),
          },
        },
      ],
      application_context: {
        brand_name: "Motio2edit",
        landing_page: "NO_PREFERENCE",
        user_action: "PAY_NOW",
        return_url: opts.returnUrl,
        cancel_url: opts.cancelUrl,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal UA order failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    id: string;
    links?: { rel: string; href: string }[];
  };
  const approveUrl =
    json.links?.find((l) => l.rel === "approve" || l.rel === "payer-action")?.href ?? null;
  return { orderId: json.id, approveUrl };
}

function paypalBase() {
  return process.env.PAYPAL_API_URL || "https://api-m.paypal.com";
}

async function paypalToken(): Promise<string> {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PayPal credentials are not configured");
  const res = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`PayPal auth failed (${res.status})`);
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

/** Fetch order details (for capture id after webhook already captured). */
export async function getUaPaypalOrder(orderId: string): Promise<any> {
  const token = await paypalToken();
  const res = await fetch(`${paypalBase()}/v2/checkout/orders/${orderId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal get order failed (${res.status}): ${text.slice(0, 160)}`);
  }
  return res.json();
}

/** Resolve a capture id from an order id (works after capture completed). */
export async function resolveUaCaptureId(orderId: string): Promise<string | null> {
  try {
    const order = await getUaPaypalOrder(orderId);
    const fromOrder = extractPaypalCaptureId(order);
    if (fromOrder) return fromOrder;
    // purchase_units payments captures
    const caps = order?.purchase_units?.[0]?.payments?.captures;
    if (Array.isArray(caps) && caps[0]?.id) return caps[0].id as string;
  } catch (e) {
    console.error("[ua-paypal] resolve capture", e);
  }
  return null;
}

/** Verify capture is exactly 0.99 USD. */
export function isValidUaRestoreCapture(resource: {
  amount?: { value?: string; currency_code?: string };
  custom_id?: string;
}): boolean {
  const currency = (resource.amount?.currency_code || "").toUpperCase();
  const value = Number(resource.amount?.value || 0);
  if (currency !== UA_RESTORE_CURRENCY) return false;
  if (Math.abs(value - UA_RESTORE_PRICE_USD) > 0.001) return false;
  return true;
}

export function parseUaSessionIdFromCustomId(customId: string | undefined): string | null {
  if (!customId) return null;
  const m = /^ua_restore:([0-9a-f-]{36})$/i.exec(customId.trim());
  return m ? m[1] : null;
}

export async function captureUaPaypalOrder(orderId: string) {
  return capturePaypalOrder(orderId);
}

/**
 * Manual operator helper only. Never call from generation-failure paths.
 * Automatic refunds are disabled for the UA restore product.
 */
export async function refundUaCapture(captureId: string, note?: string) {
  return refundPaypalCapture({
    captureId,
    amount: UA_RESTORE_PRICE_USD,
    currency: UA_RESTORE_CURRENCY,
    note: note || "Motio2edit UA restore — manual support refund",
  });
}

export { extractPaypalCaptureId, UA_RESTORE_PRODUCT };
