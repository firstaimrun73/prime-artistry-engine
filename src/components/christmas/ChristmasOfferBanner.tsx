/**
 * Site-wide Christmas promotional offer → Starter plan / pricing.
 * Visible to signed-out and signed-in visitors. Does not claim free credits or invent discounts.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X, Sparkles } from "lucide-react";
import { getPlan } from "@/lib/plans";

const DISMISS_KEY = "motio_christmas_offer_banner_v1";

export function ChristmasOfferBanner() {
  const [dismissed, setDismissed] = useState(true);
  const starter = getPlan("starter");
  const price = starter.price.USD;

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (dismissed) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-3" aria-label="Christmas offer">
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-red-600/15 via-emerald-600/10 to-amber-500/15 px-4 py-4 shadow-sm sm:px-5">
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-red-500/20 blur-2xl"
          aria-hidden
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background/80 text-xl shadow-sm"
              aria-hidden
            >
              🎄
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground sm:text-base">
                Christmas offer — Starter plan from ${price.toFixed(2)}/mo
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                Limited seasonal promotion · {starter.credits.toLocaleString()} credits / month ·
                Image, Video &amp; Music tools
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/pricing"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              View Starter plan
            </Link>
            <button
              type="button"
              aria-label="Dismiss Christmas offer"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              onClick={() => {
                setDismissed(true);
                try {
                  localStorage.setItem(DISMISS_KEY, "1");
                } catch {
                  /* ignore */
                }
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
