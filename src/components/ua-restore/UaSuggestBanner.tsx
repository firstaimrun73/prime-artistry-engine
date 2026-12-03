/**
 * Soft suggest banner for Ukrainian visitors on the main homepage.
 * Never hard-redirects. Respects opt-out cookie.
 * Signals: server geo (UA) OR browser language starting with uk.
 * Client never claims country for payment eligibility — display only.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getVisitorCountry } from "@/lib/ua-restore/ua-geo.functions";
import { hasUaRestoreOptOut, setUaRestoreOptOut } from "@/lib/ua-restore/ua-session-client";
import { UA_COPY } from "@/lib/ua-restore/ua-copy";

function browserLooksUkrainian(): boolean {
  if (typeof navigator === "undefined") return false;
  const langs = [navigator.language, ...(navigator.languages ?? [])].filter(Boolean);
  return langs.some((l) => l.toLowerCase().startsWith("uk"));
}

export function UaSuggestBanner() {
  const getCountry = useServerFn(getVisitorCountry);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hasUaRestoreOptOut()) return;
    if (browserLooksUkrainian()) {
      setShow(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await getCountry();
        if (cancelled) return;
        if (res?.country === "UA") setShow(true);
      } catch {
        /* ignore — no banner on geo failure */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getCountry]);

  if (!show) return null;

  const dismiss = () => {
    setUaRestoreOptOut();
    setShow(false);
  };

  return (
    <div
      className="border-b border-orange-500/25 bg-gradient-to-r from-orange-500/15 via-background to-violet-500/10"
      role="region"
      aria-label="Ukrainian restore"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2.5 sm:px-4">
        <p className="min-w-0 flex-1 text-xs leading-snug text-foreground sm:text-sm">
          <span className="font-semibold">{UA_COPY.headline}</span>
          <span className="mx-1.5 text-muted-foreground">·</span>
          <Link
            to="/ua/vidnovyty"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            {UA_COPY.generate}
          </Link>
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
