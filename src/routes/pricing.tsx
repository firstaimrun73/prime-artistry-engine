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
import { Crown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pricing")({
  component: PricingPage,
});

/** Progressive AI-intelligence copy — display only; does not change plan entitlements. */
const PLAN_INTELLIGENCE: Record<
  string,
  { mode: string; lines: string[] }
> = {
  starter: {
    mode: "Standard AI",
    lines: [
      "Prompt Adherence — reliable understanding and execution of everyday instructions",
      "Editing Intelligence — solid modifications with consistent subject identity",
      "Model Intelligence — Standard generation and restoration models",
    ],
  },
  pro: {
    mode: "Premium AI",
    lines: [
      "Prompt Adherence — advanced instruction following and accurate prompt execution",
      "Reference Intelligence — stronger multi-reference understanding and visual consistency",
      "Editing Intelligence — more precise edits while preserving original detail",
      "Model Intelligence — Premium models for generation and Maluto restoration",
    ],
  },
  ultra: {
    mode: "Ultra AI",
    lines: [
      "Prompt Adherence — maximum fidelity to complex prompts and creative direction",
      "Reference Intelligence — advanced multi-reference control and subject relationships",
      "Detail Preservation — superior textures, facial detail, lighting, and consistency",
      "Model Intelligence — highest-quality AI models for generation and restoration",
    ],
  },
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
      <div className="mx-auto max-w-5xl px-4 py-6 pb-24 sm:py-10 md:pb-12">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FF6A1A]/10">
            <Crown className="h-5 w-5 text-[#FF6A1A]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("pricing.title") || "Pricing"}
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Choose a plan. Credits and AI intelligence scale with each tier.
          </p>
        </div>

        <div className="mt-5 flex justify-center">
          <div className="inline-flex items-center rounded-full border border-white/10 bg-white/5 p-1 backdrop-blur">
            <button
              type="button"
              onClick={() => setInterval("month")}
              className={cn(
                "min-h-[40px] rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                interval === "month"
                  ? "bg-[#FF6A1A] text-white shadow-sm"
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
                  ? "bg-[#FF6A1A] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Yearly
              <span className="ml-1.5 text-[10px] font-bold text-emerald-500">
                {savingsMonths} mo free
              </span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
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
                  ? "border-[#FF6A1A] bg-[#FF6A1A] text-white"
                  : "border-white/10 text-muted-foreground hover:border-[#FF6A1A]/50",
              )}
            >
              {code}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3 md:items-stretch md:gap-4">
          {visiblePlans.map((plan) => {
            const isRecommended = plan.id === PRICING_POPULAR_PLAN_ID;
            const isCurrent = profile?.plan === plan.id;
            const monthlyUsd = DISPLAY_PRICES[plan.id]?.USD ?? 0;
            const annualUsd =
              DISPLAY_ANNUAL_PRICES_USD[plan.id as PurchasablePlanId] ?? monthlyUsd * 10;
            const intel = PLAN_INTELLIGENCE[plan.id] ?? {
              mode: "Standard AI",
              lines: [plan.positioning],
            };

            let priceLabel: string;
            let periodLabel: string;
            let yearlyMonthlyEquiv: string | null = null;
            if (interval === "year") {
              if (currency === "USD") priceLabel = formatPlanPrice(annualUsd, "USD");
              else if (currency === "EUR")
                priceLabel = formatPlanPrice(Math.round(annualUsd * 0.92 * 100) / 100, "EUR");
              else priceLabel = formatPlanPrice(Math.round(annualUsd * 83.5), "INR");
              periodLabel = "per year";
              yearlyMonthlyEquiv = formatPlanPrice(
                currency === "USD"
                  ? annualUsd / 12
                  : currency === "EUR"
                    ? (annualUsd * 0.92) / 12
                    : (annualUsd * 83.5) / 12,
                currency,
              );
            } else {
              const raw = DISPLAY_PRICES[plan.id]?.[currency];
              priceLabel =
                typeof raw === "number" ? formatPlanPrice(raw, currency) : raw ?? "—";
              periodLabel = "per month";
            }

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex w-full flex-col rounded-2xl border bg-card/80 p-4 backdrop-blur sm:p-5",
                  isRecommended
                    ? "border-[#FF6A1A]/50 shadow-md shadow-orange-500/10"
                    : "border-white/10",
                )}
              >
                {isRecommended && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full border border-[#FF6A1A]/40 bg-background px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#FF6A1A]">
                    Recommended
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <CrownBadge plan={plan.id} />
                  <h2 className="text-lg font-bold">{plan.name}</h2>
                </div>

                <p className="mt-2 text-3xl font-extrabold tracking-tight">{priceLabel}</p>
                <p className="text-xs text-muted-foreground">{periodLabel}</p>
                {interval === "year" && yearlyMonthlyEquiv ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    ≈ {yearlyMonthlyEquiv}/mo · {savingsMonths} months free
                  </p>
                ) : null}

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#FF6A1A]/20 bg-[#FF6A1A]/5 px-3 py-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#FF6A1A]">
                    Monthly credits
                  </span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {plan.credits.toLocaleString()}
                  </span>
                </div>

                <div className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-foreground">
                  <Sparkles className="h-3 w-3 text-[#FF6A1A]" />
                  {intel.mode}
                </div>

                <ul className="mt-3 flex-1 space-y-2">
                  {intel.lines.map((line) => (
                    <li
                      key={line}
                      className="text-[12px] leading-snug text-muted-foreground sm:text-[13px]"
                    >
                      {line}
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <Button className="mt-4 w-full" variant="outline" disabled>
                    Current plan
                  </Button>
                ) : (
                  <Button
                    className="mt-4 w-full bg-[#FF6A1A] font-semibold text-white hover:bg-[#ff7a33]"
                    onClick={() => selectPlan(plan.id)}
                  >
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
