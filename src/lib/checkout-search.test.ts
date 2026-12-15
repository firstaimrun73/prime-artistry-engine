import { describe, expect, it } from "vitest";
import { parseCheckoutSearch } from "@/lib/checkout-search";

describe("parseCheckoutSearch", () => {
  it("keeps premium_studio instead of falling back to starter", () => {
    const s = parseCheckoutSearch({ plan: "premium_studio", currency: "USD", interval: "month" });
    expect(s.plan).toBe("premium_studio");
    expect(s.currency).toBe("USD");
    expect(s.interval).toBe("month");
  });

  it("keeps plus and pro", () => {
    expect(parseCheckoutSearch({ plan: "plus" }).plan).toBe("plus");
    expect(parseCheckoutSearch({ plan: "pro" }).plan).toBe("pro");
    expect(parseCheckoutSearch({ plan: "starter" }).plan).toBe("starter");
  });

  it("falls back to starter only for unknown plans", () => {
    expect(parseCheckoutSearch({ plan: "not-a-plan" }).plan).toBe("starter");
  });
});
