/** Pixel-block generation status — orange for image, crimson for video. */
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const ORANGE = "#FF6A1A";
const CRIMSON = "#E11D48";

/** Backend-aligned stage anchors (server does not stream a live %). */
const STAGE_PCT: Record<string, number> = {
  preparing: 12,
  submitting: 28,
  generating: 58,
  finalizing: 88,
};

const STAGE_CAP: Record<string, number> = {
  preparing: 24,
  submitting: 40,
  generating: 86,
  finalizing: 96,
};

export function PixelBlockProgress({
  mode,
  statusText,
  status,
}: {
  /** Locked to the job kind — do not pass the UI tab mode. */
  mode: "image" | "video";
  statusText: string;
  status?: string;
}) {
  const accent = mode === "video" ? CRIMSON : ORANGE;
  const cells = 24;
  const base =
    status && STAGE_PCT[status] != null
      ? STAGE_PCT[status]
      : mode === "video"
        ? 45
        : 40;
  const cap =
    status && STAGE_CAP[status] != null
      ? STAGE_CAP[status]
      : mode === "video"
        ? 70
        : 65;

  const [pct, setPct] = useState(base);

  useEffect(() => {
    setPct(base);
    const t0 = Date.now();
    const id = window.setInterval(() => {
      const elapsed = (Date.now() - t0) / 1000;
      // Ease toward stage cap while waiting on the network/backend (not a fake 100%).
      const eased = base + (cap - base) * (1 - Math.exp(-elapsed / 14));
      setPct(Math.min(cap, Math.round(eased)));
    }, 400);
    return () => window.clearInterval(id);
  }, [base, cap, status]);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-4 shadow-xl backdrop-blur-xl"
      style={{ boxShadow: `0 0 0 1px ${accent}22, 0 12px 40px ${accent}18` }}
      role="status"
      aria-live="polite"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">{statusText}</p>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums text-white"
          style={{ backgroundColor: `${accent}cc` }}
        >
          {pct}%
        </span>
      </div>
      <div className="mb-1 grid grid-cols-8 gap-1" aria-hidden>
        {Array.from({ length: cells }).map((_, i) => {
          const filled = i < Math.round((pct / 100) * cells);
          return (
            <span
              key={i}
              className={cn("h-2.5 w-full rounded-[2px]")}
              style={{
                backgroundColor: accent,
                opacity: filled ? 1 : 0.22,
                animation: filled
                  ? `pixelPulse 1.2s ease-in-out ${i * 0.04}s infinite`
                  : undefined,
              }}
            />
          );
        })}
      </div>
      <p className="text-[11px] text-white/40">
        {mode === "video" ? "Rendering video…" : "Rendering image…"} · stage progress
      </p>
      <style>{`
        @keyframes pixelPulse {
          0%, 100% { opacity: 0.55; transform: scale(0.94); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
