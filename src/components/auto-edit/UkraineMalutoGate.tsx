/**
 * Gate for Ukraine Maluto flow.
 * Non-UA → children unchanged.
 * UA + remaining → children + banner.
 * UA + 0 remaining → paywall with real PayPal order/capture.
 * VPN/Tor blocked by server geo.
 */
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { UkraineMalutoPaywall } from "./UkraineMalutoPaywall";
import { writeUkraineLimitClient } from "@/lib/ukraine-maluto-client";
import type { UkraineMalutoPack } from "@/lib/ukraine-maluto";
import { UA_MALUTO_STRINGS } from "@/lib/ukraine-maluto";
import {
  getUkraineMalutoStatus,
  createUkraineMalutoPaypalOrder,
  captureUkraineMalutoPaypalOrder,
} from "@/lib/auto-edit/ukraine-auto-edit.functions";

declare global {
  interface Window {
    paypal?: any;
  }
}

type Props = { children: React.ReactNode };

function loadPaypalSdk(clientId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.paypal) {
      resolve();
      return;
    }
    const existing = document.querySelector("script[data-ua-paypal]");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("PayPal SDK failed")));
      return;
    }
    const s = document.createElement("script");
    s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD`;
    s.async = true;
    s.dataset.uaPaypal = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("PayPal SDK failed to load"));
    document.body.appendChild(s);
  });
}

export function UkraineMalutoGate({ children }: Props) {
  const getStatus = useServerFn(getUkraineMalutoStatus);
  const createOrder = useServerFn(createUkraineMalutoPaypalOrder);
  const captureOrder = useServerFn(captureUkraineMalutoPaypalOrder);

  const [ready, setReady] = useState(false);
  const [isUa, setIsUa] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
    try {
      const order = await createOrder({ data: { gens: pack.gens } });
      if (!order.orderId || !order.clientId) {
        throw new Error("PayPal order could not be created");
      }

      await loadPaypalSdk(order.clientId);

      // Use Buttons in a temporary container for approval
      await new Promise<void>((resolve, reject) => {
        const host = document.createElement("div");
        host.style.position = "fixed";
        host.style.inset = "0";
        host.style.zIndex = "9999";
        host.style.display = "flex";
        host.style.alignItems = "center";
        host.style.justifyContent = "center";
        host.style.background = "rgba(0,0,0,0.55)";
        const box = document.createElement("div");
        box.style.background = "#fff";
        box.style.padding = "20px";
        box.style.borderRadius = "16px";
        box.style.minWidth = "280px";
        const close = document.createElement("button");
        close.textContent = "Cancel";
        close.style.marginTop = "12px";
        close.onclick = () => {
          document.body.removeChild(host);
          reject(new Error("Cancelled"));
        };
        const btnHost = document.createElement("div");
        box.appendChild(btnHost);
        box.appendChild(close);
        host.appendChild(box);
        document.body.appendChild(host);

        window.paypal
          .Buttons({
            createOrder: () => order.orderId,
            onApprove: async () => {
              try {
                const res = await captureOrder({
                  data: { gens: pack.gens, orderId: order.orderId },
                });
                const left = Number(res.remaining) || 0;
                setRemaining(left);
                writeUkraineLimitClient({
                  remaining: left,
                  purchasedAt: Date.now(),
                  expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
                  packGens: pack.gens,
                });
                document.body.removeChild(host);
                resolve();
              } catch (e) {
                document.body.removeChild(host);
                reject(e);
              }
            },
            onError: (err: unknown) => {
              document.body.removeChild(host);
              reject(err instanceof Error ? err : new Error("PayPal error"));
            },
            onCancel: () => {
              document.body.removeChild(host);
              reject(new Error("Cancelled"));
            },
          })
          .render(btnHost);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Payment failed";
      if (msg !== "Cancelled") setError(msg);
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

  if (!isUa) return <>{children}</>;

  if (blocked) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <p className="text-lg font-semibold">Доступ обмежено</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          VPN, проксі та Tor не дозволені. Вимкніть VPN і відкрийте з України.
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
      {error && (
        <p className="mb-3 max-w-md px-4 text-center text-sm text-red-600">{error}</p>
      )}
      <UkraineMalutoPaywall onSelectPack={handleSelectPack} />
      {busy && (
        <p className="mt-3 text-sm text-muted-foreground">Обробка оплати…</p>
      )}
    </div>
  );
}
