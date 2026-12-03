/**
 * Ukraine-only Maluto paywall.
 * Shown only when visitor is from Ukraine and has no remaining generations.
 * Does not affect any other country or the normal credit system.
 */
import { useState } from "react";
import { UKRAINE_MALUTO_PACKS, UA_MALUTO_STRINGS, type UkraineMalutoPack } from "@/lib/ukraine-maluto";
import { UkraineAdsterraBanner } from "@/components/ads/UkraineAdsterraBanner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  onSelectPack?: (pack: UkraineMalutoPack) => void;
  className?: string;
};

export function UkraineMalutoPaywall({ onSelectPack, className }: Props) {
  const [selected, setSelected] = useState<UkraineMalutoPack>(UKRAINE_MALUTO_PACKS[0]);

  return (
    <div className={cn("w-full max-w-md mx-auto space-y-5 px-4", className)}>
      <div className="text-center space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">{UA_MALUTO_STRINGS.headline}</h2>
        <p className="text-sm text-muted-foreground">{UA_MALUTO_STRINGS.subheadline}</p>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/70 p-4 shadow-sm backdrop-blur">
        <p className="mb-3 text-center text-sm font-medium">{UA_MALUTO_STRINGS.pricingTitle}</p>

        <div className="grid gap-2">
          {UKRAINE_MALUTO_PACKS.map((pack) => (
            <button
              key={pack.gens}
              type="button"
              onClick={() => setSelected(pack)}
              className={cn(
                "flex items-center justify-between rounded-xl border px-4 py-3 text-left transition",
                selected.gens === pack.gens
                  ? "border-[#FF5A1F]/70 bg-[#FF5A1F]/10 shadow-sm"
                  : "border-border/60 bg-background/50 hover:border-[#FF5A1F]/40",
              )}
            >
              <span className="font-medium">{pack.label}</span>
              <span className="tabular-nums font-semibold text-[#FF5A1F]">
                ${pack.priceUsd.toFixed(2)}
              </span>
            </button>
          ))}
        </div>

        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {UA_MALUTO_STRINGS.pricingNote}
        </p>

        <Button
          className="mt-4 w-full rounded-full bg-gradient-to-r from-violet-600 via-[#FF5A1F] to-cyan-500 font-semibold text-white"
          onClick={() => onSelectPack?.(selected)}
        >
          Оплатити ${selected.priceUsd.toFixed(2)} · {selected.label}
        </Button>

        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          {UA_MALUTO_STRINGS.temporaryNote}
        </p>
      </div>

      {/* Ukraine-only Adsterra — never shown outside this component */}
      <div className="pt-2">
        <UkraineAdsterraBanner size="rect300x250" />
        <p className="mt-1 text-center text-[10px] text-muted-foreground">
          {UA_MALUTO_STRINGS.adsNote}
        </p>
      </div>
    </div>
  );
}
