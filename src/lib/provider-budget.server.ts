/**
 * Server-only monthly provider-unit budgets aligned to plan packaging.
 * Do not import this module from client components.
 * UI must only display credits — never these internal units or cost jargon.
 */
import type { PlanId } from "@/lib/plans";

/** Internal units reserved for provider cost control (server-side only). */
export const PLAN_PROVIDER_UNITS: Record<PlanId, number> = {
  free: 40, // ~4 standard text→image equivalents; no paid deposit
  starter: 200,
  plus: 500,
  pro: 1000,
  premium_studio: 2500,
  lite: 200,
  studio: 1200,
  business: 2500,
  ultra: 2000,
};

/** Credits granted on purchase / renewal (customer-facing). */
export const PLAN_CREDIT_GRANT: Record<PlanId, number> = {
  free: 0, // free path uses limited complimentary runs, not a cash deposit
  starter: 350,
  plus: 800,
  pro: 2500,
  premium_studio: 10000,
  lite: 350,
  studio: 5000,
  business: 10000,
  ultra: 8000,
};

/** Complimentary free-tier runs (not a credit wallet deposit). */
export const FREE_COMPLIMENTARY = {
  textToImage: 4,
  imageEdit: 1,
} as const;

export function providerUnitsForPlan(plan: PlanId | null | undefined): number {
  if (!plan) return PLAN_PROVIDER_UNITS.free;
  return PLAN_PROVIDER_UNITS[plan] ?? PLAN_PROVIDER_UNITS.free;
}

export function creditGrantForPlan(plan: PlanId | null | undefined): number {
  if (!plan) return 0;
  return PLAN_CREDIT_GRANT[plan] ?? 0;
}
