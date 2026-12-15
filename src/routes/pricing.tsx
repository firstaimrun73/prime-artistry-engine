import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { CrownBadge } from "@/components/CrownBadge";
import { useAuth } from "@/lib/auth";
import {
  PLANS,
  DISPLAY_PRICES,
  DISPLAY_ANNUAL_PRICES_USD,
  DISPLAY_CURRENCIES,
  toCheckoutCurrency,
  PRICING_SHOW_PLAN_IDS,
  PRICING_POPULAR_PLAN_ID,
  annualSavingsMonths,
  type DisplayCurrency,
  type PlanId,
  type PurchasablePlanId,
  type BillingInterval,
} from "@/lib/plans";
import { useI18n } from "@/lib/i18n";
import { Check, Crown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
});

/** Customer-facing benefits — no internal credit math. */
const PLAN_COPY: Record<string, string[]> = {
  starter: [
    "5 Standard video generations / month",
    "150+ Standard image generations / month",
    "Standard models only",
  ],
  plus: [
    "12 Standard video generations / month",
    "400 Standard image generations / month",
    "Standard models only",
  ],
  pro: [
    "35 Standard video generations / month",
    "2,000+ Standard image generations / month",
    "Standard models only — Premium locked",
    "Priority queue where available",
  ],
  premium_studio: [
    "Premium generation mode unlocked",
    "Premium image & video models where supported",
    "Advanced reference editing",
    "Priority processing · all Standard benefits",
  ],
};

function formatPlanPrice(amount: number, currency: DisplayCurrency): string {
  if (amount === 0) return "Free";
  const symbols: Record<DisplayCurrency, string> = { USD: "$", EUR: "€", INR: "₹" };
  const sym = symbols[currency] ?? "$";
  if (currency === "INR") return `${sym}${Math.round(amount).toLocaleString("en-IN")}`;
  if (Number.isInteger(amount)) return `${sym}${amount}`;
  return `${sym}${amount.toFixed(2)}`;
}

function PricingPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [currency, setCurrency] = useState<DisplayCurrency>("USD");
  const [interval, setInterval] = useState<BillingInterval>("month");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("motio2edit-display-currency");
      if (saved && (DISPLAY_CURRENCIES as string[]).includes(saved)) {
        setCurrency(saved as DisplayCurrency);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const selectPlan = (planId: PlanId) => {
    if (planId === "free") return;
    navigate({
      to: "/checkout",
      search: {
        plan: planId,
        currency: toCheckoutCurrency(currency),
        method: undefined,
        interval,
      },
    });
  };

  const visiblePlans = PLANS.filter((p) => PRICING_SHOW_PLAN_IDS.includes(p.id));
  const savingsMonths = annualSavingsMonths();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:py-12 md:pb-12">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 sm:mb-3 sm:h-11 sm:w-11">
            <Crown className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("pricing.title") || "Pricing"}
          </h1>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-muted-foreground sm:mt-2">
            Standard plans for volume. Premium Studio unlocks Premium generation.
          </p>
        </div>

        <div className="mt-5 flex justify-center sm:mt-8">
          <div className="inline-flex items-center rounded-full border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setInterval("month")}
              className={cn(
                "min-h-[40px] rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                interval === "month"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval("year")}
              className={cn(
                "min-h-[40px] rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                interval === "year"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Yearly
              <span className="ml-1.5 text-[10px] font-bold text-emerald-600">
                {savingsMonths} mo free
              </span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
          {DISPLAY_CURRENCIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setCurrency(code);
                try {
                  localStorage.setItem("motio2edit-display-currency", code);
                } catch {
                  /* ignore */
                }
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                currency === code
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-primary",
              )}
            >
              {code}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4 md:items-stretch">
          {visiblePlans.map((plan) => {
            const isRecommended = plan.id === PRICING_POPULAR_PLAN_ID;
            const isCurrent = profile?.plan === plan.id;
            const monthlyUsd = DISPLAY_PRICES[plan.id]?.USD ?? 0;
            const annualUsd =
              DISPLAY_ANNUAL_PRICES_USD[plan.id as PurchasablePlanId] ?? monthlyUsd * 10;

            let priceLabel: string;
            let periodLabel: string;
            if (interval === "year") {
              if (currency === "USD") priceLabel = formatPlanPrice(annualUsd, "USD");
              else if (currency === "EUR")
                priceLabel = formatPlanPrice(Math.round(annualUsd * 0.92 * 100) / 100, "EUR");
              else priceLabel = formatPlanPrice(Math.round(annualUsd * 83.5), "INR");
              periodLabel = "/ year";
            } else {
              const raw = DISPLAY_PRICES[plan.id]?.[currency];
              priceLabel = typeof raw === "number" ? formatPlanPrice(raw, currency) : raw ?? "—";
              periodLabel = "/ month";
            }

            const bullets = PLAN_COPY[plan.id] ?? plan.features;

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex w-full flex-col rounded-2xl border bg-card p-5",
                  isRecommended ? "border-primary/50 shadow-md shadow-primary/10" : "border-border",
                )}
              >
                {isRecommended && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full border border-primary/40 bg-background px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                    Recommended
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <CrownBadge plan={plan.id} />
                  <h2 className="text-lg font-bold">{plan.name}</h2>
                </div>

                <p className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tracking-tight sm:text-4xl">{priceLabel}</span>
                  <span className="text-sm text-muted-foreground">{periodLabel}</span>
                </p>

                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  {plan.modelTier === "standard" ? "Standard access" : "Premium unlocked"}
                </p>

                <ul className="mt-4 flex-1 space-y-2.5 border-t border-border pt-4">
                  {bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-foreground/90">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="min-w-0">{b}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <Button className="mt-5 w-full" variant="outline" disabled>
                    Current plan
                  </Button>
                ) : (
                  <Button className="mt-5 w-full font-semibold" onClick={() => selectPlan(plan.id)}>
                    Get {plan.name}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <Footer />
    </div>
  );
}
