/**
 * Ukraine-only Maluto AI pay-per-generation system (no login required).
 * Parallel to the existing credit/plan system. Does NOT affect other countries.
 *
 * Rules:
 * - Only visitors from Ukraine (cf-ipcountry === "UA") see this flow.
 * - Limits are tied to IP address (not user account).
 * - Generations are temporary: uploads + outputs deleted within 24 hours.
 * - Pricing is in USD; display can be converted to UAH on the frontend.
 * - Adsterra ads are allowed in this flow.
 */

export const UKRAINE_COUNTRY_CODE = "UA";

/** Generation packs. First generation is $0.99, subsequent ~$0.85 each. */
export const UKRAINE_MALUTO_PACKS = [
  { gens: 1, priceUsd: 0.99, label: "1 генерація" },
  { gens: 2, priceUsd: 1.7, label: "2 генерації" },
  { gens: 3, priceUsd: 2.5, label: "3 генерації" },
  { gens: 5, priceUsd: 3.5, label: "5 генерацій" },
  { gens: 10, priceUsd: 6.5, label: "10 генерацій" },
] as const;

export type UkraineMalutoPack = (typeof UKRAINE_MALUTO_PACKS)[number];

/** Ukrainian UI strings for Maluto */
export const UA_MALUTO_STRINGS = {
  title: "Maluto AI",
  headline: "Відновіть свої старі фотографії",
  subheadline: "Завантажте фото. Maluto AI відновить його з турботою.",
  uploadCta: "Завантажити фото",
  restoreCta: "Відновити фото",
  downloadCta: "Завантажити результат",
  pricingTitle: "Оберіть кількість генерацій",
  pricingNote: "Оплата через PayPal. Ліміт прив’язаний до вашої IP-адреси.",
  afterPayment: "Оплату отримано. Ви можете почати генерацію.",
  noLimitLeft: "Ліміт вичерпано. Купіть ще генерації.",
  temporaryNote: "Фото та результати видаляються через 24 години. Ми не зберігаємо ваші дані.",
  adsNote: "Реклама допомагає підтримувати сервіс.",
} as const;

/** Check if request is from Ukraine (Cloudflare header preferred). */
export function isUkraineVisitor(headers: Headers | Record<string, string | null | undefined>): boolean {
  const get = (key: string) => {
    if (headers instanceof Headers) return headers.get(key);
    return headers[key] ?? headers[key.toLowerCase()] ?? null;
  };

  const country =
    get("cf-ipcountry") ||
    get("CF-IPCountry") ||
    get("x-vercel-ip-country") ||
    get("x-country-code") ||
    "";

  return country.toUpperCase() === UKRAINE_COUNTRY_CODE;
}

/** Simple IP-based limit key (server should hash or store securely). */
export function ukraineLimitKey(ip: string): string {
  return `ua-maluto:${ip}`;
}

/**
 * Server-side limit record shape.
 * Store in KV / Redis / DB with TTL or cleanup job.
 */
export type UkraineMalutoLimit = {
  remaining: number;
  purchasedAt: number; // unix ms
  expiresAt: number;   // unix ms (optional soft expiry)
  packGens: number;
};

/** 24 hours in ms — after this, uploads + outputs must be deleted. */
export const UKRAINE_MEDIA_TTL_MS = 24 * 60 * 60 * 1000;

/** Placeholder for Adsterra — replace with real ad unit later. */
export const ADSTERRA_PLACEHOLDER = {
  enabled: true,
  note: "Replace with real Adsterra publisher / ad unit codes in Phase 2",
};
