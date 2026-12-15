/** Pixel-block generation status — orange for image, crimson for video. No fake % */
import { cn } from "@/lib/utils";

const ORANGE = "#FF6A1A";
const CRIMSON = "#E11D48";

export function PixelBlockProgress({
  mode,
  statusText,
}: {
  mode: "image" | "video";
  statusText: string;
}) {
  const accent = mode === "video" ? CRIMSON : ORANGE;
  const cells = 24;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-4 shadow-xl backdrop-blur-xl"
      style={{ boxShadow: `0 0 0 1px ${accent}22, 0 12px 40px ${accent}18` }}
    >
      <div
        className="mb-3 grid grid-cols-8 gap-1"
        aria-hidden
      >
        {Array.from({ length: cells }).map((_, i) => (
          <span
            key={i}
            className={cn("h-2.5 w-full rounded-[2px] opacity-40")}
            style={{
              backgroundColor: accent,
              animation: `pixelPulse 1.2s ease-in-out ${i * 0.04}s infinite`,
            }}
          />
        ))}
      </div>
      <p className="text-sm font-semibold text-white">{statusText}</p>
      <p className="mt-0.5 text-[11px] text-white/45">Stage status — no simulated percentage</p>
      <style>{`
        @keyframes pixelPulse {
          0%, 100% { opacity: 0.25; transform: scale(0.92); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
