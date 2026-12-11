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
  | "ultra";

export type ModelTier = "standard" | "premium" | "ultra";
export type BillingInterval = "month" | "year";

export const TRANSACTION_FEE: Record<Currency, number> = {
  USD: 1,
  EUR: 1,
  INR: 85,
};

/**
 * Credit costs (display + quoting).
 * Text-to-image: 10 credits (free signup 40 → 4 images).
 * Image edit / enhance paths should continue to use image_edit (25) where wired.
 */
export const CREDIT_COST = {
  image: 10,
  image_edit: 25,
  video: 150,
  music: 100,
  music_lite: 50,
  video_enhance: 200,
} as const;

export const ESTIMATE_ASSUMPTIONS = {
  imageCredits: CREDIT_COST.image,
  imageLabel: "standard text-to-image",
  videoCredits: CREDIT_COST.video,
  videoLabel: "5s Standard SD video",
  musicCredits: CREDIT_COST.music_lite,
  musicLabel: "instrumental track",
} as const;

export const STANDARD_IMAGE_CREDIT_COST = 10;
export const IMAGE_EDIT_CREDIT_COST = 25;
export const UNLIMITED_CREDITS = 9_999_999;
export const FREE_SIGNUP_CREDITS = 40;

/** Purchased / plan credits expire after this many months (policy text + future enforcement). */
export const CREDIT_EXPIRY_MONTHS = 4;

export const CREDIT_TOPUP = {
  id: "credit-topup-499",
  name: "Credit Boost",
  price: 4.99,
  credits: 350,
  type: "one_time" as const,
  description: "350 AI credits",
  bullets: ["350 AI credits", `Expire after ${CREDIT_EXPIRY_MONTHS} months`, "Works with any plan"],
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
  return Math.floor(credits / STANDARD_IMAGE_CREDIT_COST);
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
 * Public plans — beginner-friendly pricing (FB / mobile buyers).
 * Plan IDs unchanged for billing compatibility.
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
    positioning: "Start with Standard AI.",
    features: [`${FREE_SIGNUP_CREDITS} starter credits`, "~4 text-to-image generations"],
  },
  {
    id: "starter",
    name: "Starter",
    credits: 600,
    video: true,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 4.99, EUR: 4.59, INR: 399 },
    priceAnnualUSD: 49.9,
    publicOffer: true,
    positioning: "Standard AI · reliable prompt execution for everyday creates.",
    features: [
      "600 credits / month",
      "Text-to-image from 10 credits",
      "Image edit 25 credits",
      "Standard quality · single reference",
      "Short SD video where available",
      "Watermark-free exports",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    credits: 1800,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "premium",
    price: { USD: 9.99, EUR: 9.19, INR: 849 },
    priceAnnualUSD: 99.9,
    publicOffer: true,
    positioning: "Premium AI · stronger adherence and multi-reference control.",
    features: [
      "1,800 credits / month",
      "Advanced prompt adherence",
      "Multi-reference images",
      "Premium quality · Maluto restore",
      "HD video where available",
      "Priority processing",
    ],
  },
  {
    id: "ultra",
    name: "Ultra AI",
    credits: 5000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "ultra",
    price: { USD: 19.99, EUR: 18.49, INR: 1699 },
    priceAnnualUSD: 199.9,
    publicOffer: true,
    positioning: "Ultra AI · maximum fidelity and model access.",
    features: [
      "5,000 credits / month",
      "Maximum prompt adherence",
      "Advanced multi-reference",
      "Ultra models · best detail preservation",
      "Longer HD video where available",
      "Priority processing",
    ],
  },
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
    id: "plus",
    name: "Plus",
    credits: 800,
    video: true,
    priority: false,
    bestQuality: false,
    modelTier: "standard",
    price: { USD: 9.99, EUR: 9.19, INR: 899 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy Plus plan.",
    features: ["Legacy plan"],
  },
  {
    id: "studio",
    name: "AI Studio",
    credits: 5000,
    video: true,
    priority: true,
    bestQuality: true,
    modelTier: "ultra",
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
    modelTier: "ultra",
    price: { USD: 110, EUR: 101.99, INR: 9999 },
    priceAnnualUSD: 0,
    publicOffer: false,
    positioning: "Legacy Master Studio plan.",
    features: ["Legacy plan"],
  },
];

export const PRICING_SHOW_PLAN_IDS: PlanId[] = ["starter", "pro", "ultra"];
export const PRICING_POPULAR_PLAN_ID: PlanId = "pro";
export type PurchasablePlanId = "starter" | "pro" | "ultra";

export const PLAN_CREDITS: Record<PlanId, number> = {
  free: FREE_SIGNUP_CREDITS,
  starter: 600,
  pro: 1800,
  ultra: 5000,
  lite: 350,
  plus: 800,
  studio: 5000,
  business: 10000,
};

export const PLAN_MODEL_TIER: Record<PlanId, ModelTier> = {
  free: "standard",
  starter: "standard",
  lite: "standard",
  plus: "standard",
  pro: "premium",
  ultra: "ultra",
  studio: "ultra",
  business: "ultra",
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
  pro: { USD: 9.99, EUR: 9.19, INR: 849 },
  ultra: { USD: 19.99, EUR: 18.49, INR: 1699 },
  lite: { USD: 4.99, EUR: 4.59, INR: 449 },
  plus: { USD: 9.99, EUR: 9.19, INR: 899 },
  studio: { USD: 55, EUR: 50.99, INR: 4999 },
  business: { USD: 110, EUR: 101.99, INR: 9999 },
};

export const DISPLAY_ANNUAL_PRICES_USD: Record<PurchasablePlanId, number> = {
  starter: 49.9,
  pro: 99.9,
  ultra: 199.9,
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
