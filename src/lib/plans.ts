// Checkout currency helpers + plan definitions for Motio2edit public pricing.
export type Currency = "USD" | "EUR" | "INR";
export type PaymentMethod = "card" | "paypal";

export const ALL_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: "card", label: "Credit / Debit Card" },
];

export const CURRENCY_METHODS: Record<Currency, PaymentMethod[]> = {
  INR: ["card"],
  USD: ["card"],
  EUR: ["card"],
};

export type CardProvider = "paypal" | "razorpay";

export const CARD_PROVIDERS: { id: CardProvider; label: string; note: string }[] = [
  { id: "paypal", label: "PayPal", note: "PayPal or card (USD)" },
  { id: "razorpay", label: "Razorpay", note: "UPI / cards — India (INR)" },
];

export function cardProvidersForCurrency(currency: Currency): typeof CARD_PROVIDERS {
  if (currency === "INR") return CARD_PROVIDERS.filter((p) => p.id === "razorpay");
  return CARD_PROVIDERS.filter((p) => p.id === "paypal");
}

export function defaultCardProvider(currency: Currency): CardProvider {
  return currency === "INR" ? "razorpay" : "paypal";
}

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  USD: "$",
  EUR: "€",
  INR: "₹",
};

export type PlanId =
  | "free"
  | "lite"
  | "plus"
  | "pro"
  | "studio"
  | "business"
  | "starter"
  | "ultra"
  | "premium_studio";

export type ModelTier = "standard" | "premium" | "ultra";
export type BillingInterval = "month" | "year";

export const TRANSACTION_FEE: Record<Currency, number> = {
  USD: 1,
  EUR: 1,
  INR: 85,
};

export const CREDIT_COST = {
  image: 25,
  video: 150,
  music: 100,
  music_lite: 50,
  video_enhance: 200,
} as const;

/** Authoritative Standard path costs used for plan packaging (see image/standard/credits.ts). */
export const PLAN_PACKAGING = {
  /** Text→Image SD credits */
  imageT2iSd: 10,
  /** Typical 5s Standard video reservation */
  videoStandard5s: 150,
} as const;

export const ESTIMATE_ASSUMPTIONS = {
  imageCredits: PLAN_PACKAGING.imageT2iSd,
  imageLabel: "standard text-to-image",
  videoCredits: PLAN_PACKAGING.videoStandard5s,
  videoLabel: "5s Standard SD video",
  musicCredits: CREDIT_COST.music_lite,
  musicLabel: "instrumental track",
} as const;

export const STANDARD_IMAGE_CREDIT_COST = 25;
export const UNLIMITED_CREDITS = 9_999_999;
export const FREE_SIGNUP_CREDITS = 40;

export const CREDIT_TOPUP = {
  id: "credit-topup-499",
  name: "Credit Boost",
  price: 4.99,
  credits: 350,
  type: "one_time" as const,
  description: "350 AI credits",
  bullets: ["350 AI credits", "Never expire", "Works with any plan"],
} as const;

export const CREDIT_ADDON_PACKS = [
  { id: "credit-boost-499", name: "Credit Boost", priceUsd: 4.99, credits: 350, type: "one_time" as const },
  { id: "creator-boost-999", name: "Creator Boost", priceUsd: 9.99, credits: 600, type: "one_time" as const },
  { id: "studio-boost-1999", name: "Studio Boost", priceUsd: 19.99, credits: 1300, type: "one_time" as const },
  { id: "mega-boost-3999", name: "Mega Boost", priceUsd: 39.99, credits: 2800, type: "one_time" as const },
] as const;

export function creditsLabel(credits: number): string {
  return credits >= UNLIMITED_CREDITS ? "Unlimited" : String(credits);
}

export function estimatedStandardImages(credits: number): number {
  return Math.floor(credits / PLAN_PACKAGING.imageT2iSd);
}

export function estimatedStandardVideos(credits: number): number {
  return Math.floor(credits / PLAN_PACKAGING.videoStandard5s);
}

export function estimatedGenerations(credits: number) {
  return {
    images: Math.floor(credits / ESTIMATE_ASSUMPTIONS.imageCredits),
    videos: Math.floor(credits / ESTIMATE_ASSUMPTIONS.videoCredits),
    music: Math.floor(credits / ESTIMATE_ASSUMPTIONS.musicCredits),
  };
}

export type GenerationType = keyof typeof CREDIT_COST;

export type Plan = {
  id: PlanId;
  name: string;
  credits: number;
  video: boolean;
  priority: boolean;
  bestQuality: boolean;
  modelTier: ModelTier;
  price: Record<Currency, number>;
  priceAnnualUSD: number;
  features: string[];
  positioning: string;
  publicOffer: boolean;
  /** Marketing allocation — enforcement is still credit-based on the server. */
  monthlyImageGenerations?: number;
  monthlyVideoGenerations?: number;
};

export const MUSIC_STUDIO_MODE_LABELS = [
  "Song",
  "Instrumental",
  "BGM",
  "Voiceover",
  "SFX",
  "Video music",
] as const;

/**
 * Credit pool formula (server-authoritative, no parallel quota table):
 *   credits ≈ videoCount * 150 + imageCount * 10  (T2I SD)
 * Mixed use shares one balance; heavier I2I (25–30 cr) reduces count.
 *
 * COGS note (approx provider $):
 * - H3 Max 480p 5s ≈ $0.15; Turbo ≈ $0.125
 * - Flux Klein T2I is low single-cent to low tens of cents class
 * - Pro at 2,000 T2I + 35 video is aggressive on margin — monitor actual COGS
 */
export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    credits: FREE_SIGNUP_CREDITS,
    video: false,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 0, EUR: 0, INR: 0 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Try Standard AI Studio.",
    features: [`${FREE_SIGNUP_CREDITS} starter credits`, "Standard image tools"],
  },
  {
    id: "starter",
    name: "Starter",
    credits: 5 * PLAN_PACKAGING.videoStandard5s + 150 * PLAN_PACKAGING.imageT2iSd, // 2250
    video: true,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 4.99, EUR: 4.59, INR: 399 },
    priceAnnualUSD: 49.9,
    publicOffer: true,
    monthlyImageGenerations: 150,
    monthlyVideoGenerations: 5,
    positioning: "Standard mode only — everyday image & short video.",
    features: [
      "5 Standard video generations / month",
      "150+ Standard image generations / month",
      "Standard models only",
      "Watermark-free exports",
    ],
  },
  {
    id: "plus",
    name: "Plus",
    credits: 12 * PLAN_PACKAGING.videoStandard5s + 400 * PLAN_PACKAGING.imageT2iSd, // 5800
    video: true,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 9.99, EUR: 9.19, INR: 849 },
    priceAnnualUSD: 99.9,
    publicOffer: true,
    monthlyImageGenerations: 400,
    monthlyVideoGenerations: 12,
    positioning: "More Standard capacity for regular creators.",
    features: [
      "12 Standard video generations / month",
      "400 Standard image generations / month",
      "Standard models only",
      "Watermark-free exports",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    credits: 35 * PLAN_PACKAGING.videoStandard5s + 2000 * PLAN_PACKAGING.imageT2iSd, // 25250
    video: true,
    priority: true,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 24.99, EUR: 22.99, INR: 2099 },
    priceAnnualUSD: 249.9,
    publicOffer: true,
    monthlyImageGenerations: 2000,
    monthlyVideoGenerations: 35,
    positioning: "High-volume Standard generation — Premium still locked.",
    features: [
      "35 Standard video generations / month",
      "2,000+ Standard image generations / month",
      "Standard models only — Premium locked",
      "Priority queue where available",
      "Watermark-free exports",
    ],
  },
  {
    id: "premium_studio",
    name: "Premium Studio",
    credits: 20000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "premium",
    price: { USD: 110, EUR: 101.99, INR: 9999 },
    priceAnnualUSD: 1100,
    publicOffer: true,
    monthlyImageGenerations: 1500,
    monthlyVideoGenerations: 40,
    positioning: "Unlocks Premium generation modes and higher-quality models.",
    features: [
      "Premium generation mode unlocked",
      "Premium image models & advanced reference editing",
      "Premium video models where supported",
      "Higher-quality options & priority processing",
      "All Standard benefits included",
    ],
  },
  // Legacy / compatibility (not on public pricing grid)
  {
    id: "lite",
    name: "Lite",
    credits: 350,
    video: true,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 4.99, EUR: 4.59, INR: 449 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy Lite plan.",
    features: ["Legacy plan"],
  },
  {
    id: "studio",
    name: "AI Studio",
    credits: 5000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "premium",
    price: { USD: 55, EUR: 50.99, INR: 4999 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy AI Studio plan.",
    features: ["Legacy plan"],
  },
  {
    id: "business",
    name: "Master Studio",
    credits: 10000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "premium",
    price: { USD: 110, EUR: 101.99, INR: 9999 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy Master Studio — treated like Premium access.",
    features: ["Legacy plan"],
  },
  {
    id: "ultra",
    name: "Ultra AI",
    credits: 8000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "ultra",
    price: { USD: 89.99, EUR: 82.99, INR: 7499 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy Ultra — maps to highest tier.",
    features: ["Legacy plan"],
  },
];

export const PRICING_SHOW_PLAN_IDS: PlanId[] = [
  "starter",
  "plus",
  "pro",
  "premium_studio",
];
export const PRICING_POPULAR_PLAN_ID: PlanId = "plus";
export type PurchasablePlanId = "starter" | "plus" | "pro" | "premium_studio";

export const PLAN_CREDITS: Record<PlanId, number> = {
  free: FREE_SIGNUP_CREDITS,
  starter: 5 * PLAN_PACKAGING.videoStandard5s + 150 * PLAN_PACKAGING.imageT2iSd,
  plus: 12 * PLAN_PACKAGING.videoStandard5s + 400 * PLAN_PACKAGING.imageT2iSd,
  pro: 35 * PLAN_PACKAGING.videoStandard5s + 2000 * PLAN_PACKAGING.imageT2iSd,
  premium_studio: 20000,
  lite: 350,
  studio: 5000,
  business: 10000,
  ultra: 8000,
};

/**
 * Premium generation is LOCKED on Starter, Plus, and Pro.
 * Only premium_studio (and legacy studio/business/ultra) unlock Premium+.
 */
export const PLAN_MODEL_TIER: Record<PlanId, ModelTier> = {
  free: "standard",
  starter: "standard",
  plus: "standard",
  pro: "standard",
  lite: "standard",
  premium_studio: "premium",
  studio: "premium",
  business: "premium",
  ultra: "ultra",
};

export function getModelTier(plan: PlanId | null | undefined): ModelTier {
  if (!plan) return "standard";
  return PLAN_MODEL_TIER[plan] ?? "standard";
}

export function canAccessModelTier(
  userPlan: PlanId | null | undefined,
  required: ModelTier,
): boolean {
  const rank: Record<ModelTier, number> = { standard: 0, premium: 1, ultra: 2 };
  return rank[getModelTier(userPlan)] >= rank[required];
}

export function planHasPremiumAccess(plan: PlanId | null | undefined): boolean {
  return canAccessModelTier(plan, "premium");
}

export function getPlan(id: PlanId): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

export function findPlan(id: string | undefined | null): Plan | undefined {
  if (!id) return undefined;
  return PLANS.find((p) => p.id === id);
}

export type DisplayCurrency = "USD" | "EUR" | "INR";
export const DISPLAY_CURRENCIES: DisplayCurrency[] = ["USD", "EUR", "INR"];

export const DISPLAY_PRICES: Record<PlanId, Record<DisplayCurrency, number>> = {
  free: { USD: 0, EUR: 0, INR: 0 },
  starter: { USD: 4.99, EUR: 4.59, INR: 399 },
  plus: { USD: 9.99, EUR: 9.19, INR: 849 },
  pro: { USD: 24.99, EUR: 22.99, INR: 2099 },
  premium_studio: { USD: 110, EUR: 101.99, INR: 9999 },
  lite: { USD: 4.99, EUR: 4.59, INR: 449 },
  studio: { USD: 55, EUR: 50.99, INR: 4999 },
  business: { USD: 110, EUR: 101.99, INR: 9999 },
  ultra: { USD: 89.99, EUR: 82.99, INR: 7499 },
};

export const DISPLAY_ANNUAL_PRICES_USD: Record<PurchasablePlanId, number> = {
  starter: 49.9,
  plus: 99.9,
  pro: 249.9,
  premium_studio: 1100,
};

export function annualSavingsMonths(): number {
  return 2;
}

export function toCheckoutCurrency(c: DisplayCurrency): Currency {
  return c;
}

export function monthlyCreditsForPlan(planId: PlanId): number {
  return PLAN_CREDITS[planId] ?? 0;
}

export function estimatePaypalNetUsd(grossUsd: number): {
  gross: number;
  fee: number;
  net: number;
} {
  const fee = grossUsd * 0.044 + 0.3;
  return {
    gross: +grossUsd.toFixed(2),
    fee: +fee.toFixed(2),
    net: +(grossUsd - fee).toFixed(2),
  };
}
