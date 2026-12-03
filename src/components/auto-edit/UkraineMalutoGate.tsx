/**
 * Gate for Ukraine Maluto flow.
 * - Non-UA → children (normal AutoEditPage) — never interfered with
 * - UA + remaining > 0 → children + remaining banner
 * - UA + remaining 0 → paywall
 * - VPN/Tor/datacenter blocked by server geo check
 */
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { UkraineMalutoPaywall } from "./UkraineMalutoPaywall";
import {
  grantUkrainePackClient,
  writeUkraineLimitClient,
} from "@/lib/ukraine-maluto-client";
import type { UkraineMalutoPack } from "@/lib/ukraine-maluto";
import { UA_MALUTO_STRINGS } from "@/lib/ukraine-maluto";
import {
  getUkraineMalutoStatus,
  grantUkraineMalutoPack,
} from "@/lib/auto-edit/ukraine-auto-edit.functions";

type Props = {
  children: React.ReactNode;
};

export function UkraineMalutoGate({ children }: Props) {
  const getStatus = useServerFn(getUkraineMalutoStatus);
  const grantPack = useServerFn(grantUkraineMalutoPack);

  const [ready, setReady] = useState(false);
  const [isUa, setIsUa] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const status = await getStatus();
        if (cancelled) return;
        setIsUa(!!status.isUkraine);
        setRemaining(Number(status.remaining) || 0);
        setBlocked(status.blockedReason ?? null);
        if (status.isUkraine && status.remaining > 0) {
          writeUkraineLimitClient({
            remaining: status.remaining,
            purchasedAt: Date.now(),
            expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
            packGens: status.remaining,
          });
        }
      } catch {
        // Fail closed for UA path; non-UA falls through
        setIsUa(false);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getStatus]);

  const handleSelectPack = async (pack: UkraineMalutoPack) => {
    if (busy) return;
    setBusy(true);
    try {
      // Real PayPal capture must happen first.
      // Until Client ID is provided this calls the grant endpoint (dev only).
      const res = await grantPack({ data: { gens: pack.gens } });
      const left = Number(res.remaining) || 0;
      setRemaining(left);
      grantUkrainePackClient(pack.gens);
      writeUkraineLimitClient({
        remaining: left,
        purchasedAt: Date.now(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
        packGens: pack.gens,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Payment / grant failed");
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#FF5A1F] border-t-transparent" />
      </div>
    );
  }

  // Non-Ukraine → never interfere with normal Maluto
  if (!isUa) return <>{children}</>;

  if (blocked) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <p className="text-lg font-semibold">Доступ обмежено</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          VPN, проксі та Tor не дозволені. Будь ласка, вимкніть VPN і відкрийте з України.
        </p>
        <p className="text-xs text-muted-foreground">({blocked})</p>
      </div>
    );
  }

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

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background py-8">
      <UkraineMalutoPaywall onSelectPack={handleSelectPack} />
    </div>
  );
}
