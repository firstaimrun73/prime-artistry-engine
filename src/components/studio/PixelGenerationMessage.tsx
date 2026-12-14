import { useEffect, useState } from "react";

type Props = {
  mode: "image" | "video";
  statusText: string;
  /** Real provider progress only (0–100). Omit for indeterminate animation. */
  providerProgress?: number;
};

/**
 * Compact in-chat pixel-grid status for generation.
 * Never claims a fake percentage as backend progress.
 */
export function PixelGenerationMessage({
  mode,
  statusText,
  providerProgress,
}: Props) {
  const [visual, setVisual] = useState(12);
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  useEffect(() => {
    if (providerProgress !== undefined) {
      setVisual(Math.max(0, Math.min(99, providerProgress)));
      return;
    }
    if (reducedMotion) {
      setVisual(40);
      return;
    }
    const id = window.setInterval(() => {
      setVisual((v) => (v >= 88 ? 18 : v + 3));
    }, 450);
    return () => window.clearInterval(id);
  }, [providerProgress, reducedMotion]);

  const cells = Array.from({ length: 64 }, (_, i) => i);
  const lit = Math.round((visual / 100) * cells.length);

  return (
    <section
      className="w-full max-w-[420px] rounded-2xl border border-white/10 bg-[#11100F] p-4 text-white"
      aria-live="polite"
      aria-label={statusText}
    >
      <p className="text-sm font-semibold">{statusText}</p>
      <div className="mt-4 grid grid-cols-8 gap-1.5" aria-hidden>
        {cells.map((cell) => (
          <span
            key={cell}
            className="aspect-square rounded-[3px]"
            style={{
              background:
                cell < lit ? "#FF6A1A" : "rgba(255,255,255,.08)",
            }}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-between">
        <span className="text-xs text-white/55">
          {mode === "image"
            ? "PIXEL IMAGE PROCESSING"
            : "VIDEO FRAME PROCESSING"}
        </span>
        {providerProgress !== undefined ? (
          <strong className="text-[#FF7A2E]">{visual}%</strong>
        ) : (
          <span className="text-xs text-white/55">Processing</span>
        )}
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-[#FF6A1A] transition-[width] duration-300"
          style={{ width: `${visual}%` }}
        />
      </div>
    </section>
  );
}
