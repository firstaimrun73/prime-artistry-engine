/**
 * Soft suggest banner for Ukrainian visitors only (server geo = UA).
 * Never hard-redirects. Respects opt-out cookie.
 * Language alone is NOT enough — avoids showing to diaspora outside Ukraine.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getVisitorCountry } from "@/lib/ua-restore/ua-geo.functions";
import { hasUaRestoreOptOut, setUaRestoreOptOut } from "@/lib/ua-restore/ua-session-client";
import { UA_COPY } from "@/lib/ua-restore/ua-copy";

export function UaSuggestBanner() {
  const getCountry = useServerFn(getVisitorCountry);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hasUaRestoreOptOut()) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await getCountry();
        if (cancelled) return;
        if (r?.country === "UA") setShow(true);
      } catch {
        /* soft fail closed */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getCountry]);

  if (!show) return null;

  return (
    <div className="relative z-20 border-b border-[#FF6A1A]/25 bg-[#FF6A1A]/10 px-3 py-2.5 text-[#F5F1EC]">
      <div className="mx-auto flex max-w-3xl items-start gap-2 sm:items-center">
        <div className="min-w-0 flex-1 text-[12px] leading-snug sm:text-[13px]">
          <span className="font-semibold">{UA_COPY.headline}</span>
          <span className="text-white/70"> — {UA_COPY.subtext}</span>
          <Link
            to="/ua/vidnovyty"
            className="ml-2 inline-block font-bold text-[#FF6A1A] underline-offset-2 hover:underline"
          >
            {UA_COPY.generate}
          </Link>
        </div>
        <button
          type="button"
          aria-label="Close"
          className="shrink-0 rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
          onClick={() => {
            setUaRestoreOptOut();
            setShow(false);
          }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
