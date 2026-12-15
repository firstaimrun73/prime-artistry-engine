/** Pixel-block generation status — orange locked for image, crimson locked for video. */
import { cn } from "@/lib/utils";

const ORANGE = "#FF6A1A";
const CRIMSON = "#E11D48";

const STAGE_PCT: Record<string, number> = {
  preparing: 12,
  submitting: 28,
  generating: 62,
  finalizing: 88,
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
  const pct =
    status && STAGE_PCT[status] != null
      ? STAGE_PCT[status]
      : mode === "video"
        ? 45
        : 40;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-4 shadow-xl backdrop-blur-xl"
      style={{ boxShadow: `0 0 0 1px ${accent}22, 0 12px 40px ${accent}18` }}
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
      <div className="mb-2 grid grid-cols-8 gap-1" aria-hidden>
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
      <p className="text-[11px] text-white/45">
        {mode === "video" ? "Video job" : "Image job"} · color locked to this generation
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
