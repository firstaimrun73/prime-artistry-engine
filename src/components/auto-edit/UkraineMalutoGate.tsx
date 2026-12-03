/**
 * Gate for Ukraine Maluto flow.
 * - If visitor is not Ukraine → render children (normal AutoEditPage behavior).
 * - If Ukraine + has remaining generations → allow children.
 * - If Ukraine + no remaining → show UkraineMalutoPaywall.
 *
 * This component never changes behavior for non-UA visitors.
 */
import { useEffect, useState } from "react";
import { UkraineMalutoPaywall } from "./UkraineMalutoPaywall";
import {
  grantUkrainePackClient,
  readUkraineLimitClient,
} from "@/lib/ukraine-maluto-client";
import type { UkraineMalutoPack } from "@/lib/ukraine-maluto";
import { UA_MALUTO_STRINGS } from "@/lib/ukraine-maluto";

type Props = {
  children: React.ReactNode;
  /** Soft client-side Ukraine flag. Real enforcement must be server-side. */
  forceUkraine?: boolean;
};

export function UkraineMalutoGate({ children, forceUkraine = false }: Props) {
  const [ready, setReady] = useState(false);
  const [isUa, setIsUa] = useState(false);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    // Soft detection — replace with real header/meta from server later
    const country =
      (document.querySelector('meta[name="cf-ipcountry"]') as HTMLMetaElement)?.content ||
      (window as any).__UA_COUNTRY__ ||
      "";
    const ua = forceUkraine || country.toUpperCase() === "UA";
    setIsUa(ua);

    if (ua) {
      const limit = readUkraineLimitClient();
      setRemaining(limit?.remaining ?? 0);
    }
    setReady(true);
  }, [forceUkraine]);

  const handleSelectPack = (pack: UkraineMalutoPack) => {
    // Placeholder: real PayPal checkout will replace this
    // For now grant the pack so UI flow can be tested
    const granted = grantUkrainePackClient(pack.gens);
    setRemaining(granted.remaining);
    // TODO Phase 2.5: redirect to PayPal with pack.gens + priceUsd
    alert(
      `PayPal placeholder\n${pack.label} · $${pack.priceUsd.toFixed(2)}\n\nAfter real payment this will grant ${pack.gens} generations.`,
    );
  };

  if (!ready) return null;

  // Non-Ukraine → never interfere
  if (!isUa) return <>{children}</>;

  // Ukraine with remaining generations → allow normal Maluto UI
  if (remaining > 0) {
    return (
      <div className="relative">
        <div className="sticky top-0 z-30 bg-emerald-500/10 px-3 py-1.5 text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
          Залишилось генерацій: {remaining} · {UA_MALUTO_STRINGS.temporaryNote}
        </div>
        {children}
      </div>
    );
  }

  // Ukraine with zero remaining → paywall
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background py-8">
      <UkraineMalutoPaywall onSelectPack={handleSelectPack} />
    </div>
  );
}
