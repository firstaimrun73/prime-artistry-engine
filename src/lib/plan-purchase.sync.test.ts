import { describe, expect, it } from "vitest";
import { DISPLAY_PRICES, PLAN_CREDITS, PRICING_SHOW_PLAN_IDS } from "./plans";
import { PLAN_PURCHASE, planFromCredits, isPurchasablePlan } from "./payments.server";

/**
 * Server checkout amounts/credits must stay locked to plans.ts.
 * Never charge a client-submitted price.
 */
describe("PLAN_PURCHASE sync with plans.ts", () => {
  it("covers every paid plan id shown on pricing", () => {
    for (const id of PRICING_SHOW_PLAN_IDS) {
      expect(isPurchasablePlan(id)).toBe(true);
      expect(PLAN_PURCHASE[id as keyof typeof PLAN_PURCHASE]).toBeDefined();
    }
  });

  it("matches PLAN_CREDITS and DISPLAY_PRICES USD/INR for public + legacy plans", () => {
    const ids = Object.keys(PLAN_PURCHASE) as (keyof typeof PLAN_PURCHASE)[];
    for (const id of ids) {
      const pkg = PLAN_PURCHASE[id];
      expect(pkg.credits).toBe(PLAN_CREDITS[id]);
      expect(pkg.amountUSD).toBe(DISPLAY_PRICES[id].USD);
      expect(pkg.amountINR).toBe(DISPLAY_PRICES[id].INR);
    }
  });

  it("planFromCredits maps unique monthly allocations to plan ids", () => {
    expect(planFromCredits(PLAN_CREDITS.starter)).toBe("starter");
    expect(planFromCredits(PLAN_CREDITS.plus)).toBe("plus");
    expect(planFromCredits(PLAN_CREDITS.pro)).toBe("pro");
    expect(planFromCredits(PLAN_CREDITS.premium_studio)).toBe("premium_studio");
    expect(planFromCredits(999)).toBeNull();
  });

  it("does not include free as purchasable", () => {
    expect(isPurchasablePlan("free")).toBe(false);
    expect("free" in PLAN_PURCHASE).toBe(false);
  });
});
