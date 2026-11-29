import { useMemo } from "react";
import { cn } from "@/lib/utils";

/**
 * Motio2edit mark — rounded app tile + generative spark (star + plus).
 * Brand primary orange (matches site CTAs / Generate button).
 * Header size kept large enough to read at a glance on mobile.
 */
export function MotioMarkIcon({
  className,
  animate = false,
}: {
  className?: string;
  animate?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(animate && "motio-mark-animate", className)}
      aria-hidden
    >
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="11"
        className="fill-primary/15 stroke-primary"
        strokeWidth="2.25"
      />
      <path
        d="M24 11.5 L26.35 20.15 L35 22.5 L26.35 24.85 L24 33.5 L21.65 24.85 L13 22.5 L21.65 20.15 Z"
        className="fill-primary"
      />
      <path
        d="M24 15.2v14.6M16.7 22.5h14.6"
        className="stroke-primary"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M34.2 13.2 L35.05 15.35 L37.3 16.2 L35.05 17.05 L34.2 19.2 L33.35 17.05 L31.1 16.2 L33.35 15.35 Z"
        className="fill-primary"
      />
      <circle cx="16.2" cy="30.8" r="1.55" className="fill-primary" opacity="0.9" />
    </svg>
  );
}

/** Calendar windows (local device time). Effects auto-stop after the window. */
export type SeasonalMode = "none" | "christmas" | "newyear";

export function getSeasonalMode(now = new Date()): SeasonalMode {
  const m = now.getMonth(); // 0-based
  const d = now.getDate();
  // Christmas: Dec 1 – Dec 26 (after Boxing Day in most countries, effect ends)
  if (m === 11 && d >= 1 && d <= 26) return "christmas";
  // New Year: Dec 31 – Jan 2
  if (m === 11 && d >= 31) return "newyear";
  if (m === 0 && d <= 2) return "newyear";
  return "none";
}

export function BrandMark({
  className,
  showIcon = true,
  size = "md",
  animateIcon = false,
}: {
  className?: string;
  showIcon?: boolean;
  size?: "sm" | "md" | "lg";
  animateIcon?: boolean;
}) {
  const season = useMemo(() => getSeasonalMode(), []);

  const text =
    size === "lg"
      ? "text-xl sm:text-2xl"
      : size === "sm"
        ? "text-sm"
        : "text-base sm:text-lg";
  const icon =
    size === "lg"
      ? "h-9 w-9 sm:h-10 sm:w-10"
      : size === "sm"
        ? "h-6 w-6"
        : "h-8 w-8 sm:h-9 sm:w-9";

  return (
    <span
      className={cn(
        "notranslate inline-flex min-w-0 items-center gap-2 font-extrabold tracking-tight",
        className,
      )}
      translate="no"
      data-no-translate
    >
      {showIcon && (
        <MotioMarkIcon className={cn(icon, "shrink-0")} animate={animateIcon || season !== "none"} />
      )}
      <span className={cn("relative leading-none whitespace-nowrap", text)}>
        {season === "christmas" && (
          <span
            className="motio-season-tree pointer-events-none absolute -left-4 -top-2 text-[11px] sm:-left-5 sm:text-sm"
            aria-hidden
          >
            🎄
          </span>
        )}
        {season === "newyear" && (
          <span
            className="motio-season-spark pointer-events-none absolute -left-3.5 -top-1.5 text-[10px] sm:-left-4 sm:text-xs"
            aria-hidden
          >
            ✨
          </span>
        )}
        <span
          className={cn(
            season === "christmas" && "motio-season-xmas",
            season === "newyear" && "motio-season-ny",
          )}
        >
          Motio<span className="text-primary">2</span>edit
        </span>
        {season === "christmas" && (
          <span
            className="motio-season-flake pointer-events-none absolute -right-3 -top-1 text-[9px] opacity-80 sm:-right-4 sm:text-[11px]"
            aria-hidden
          >
            ❄️
          </span>
        )}
        {season === "newyear" && (
          <span
            className="motio-season-spark2 pointer-events-none absolute -right-3 top-0 text-[9px] sm:-right-3.5 sm:text-[10px]"
            aria-hidden
          >
            🎉
          </span>
        )}
      </span>
      {season !== "none" && (
        <style>{`
          @keyframes motioXmasGlow {
            0%, 100% { text-shadow: 0 0 0 transparent; filter: brightness(1); }
            50% { text-shadow: 0 0 10px rgba(255, 90, 31, 0.45); filter: brightness(1.06); }
          }
          @keyframes motioTreeBob {
            0%, 100% { transform: translateY(0) rotate(-4deg); }
            50% { transform: translateY(-2px) rotate(4deg); }
          }
          @keyframes motioFlake {
            0%, 100% { transform: translateY(0); opacity: 0.7; }
            50% { transform: translateY(3px); opacity: 1; }
          }
          @keyframes motioNyPulse {
            0%, 100% { text-shadow: 0 0 0 transparent; }
            50% { text-shadow: 0 0 12px rgba(250, 204, 21, 0.5), 0 0 4px rgba(255, 90, 31, 0.35); }
          }
          @keyframes motioSparkSpin {
            0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.85; }
            50% { transform: scale(1.15) rotate(12deg); opacity: 1; }
          }
          .motio-season-xmas {
            animation: motioXmasGlow 2.8s ease-in-out infinite;
          }
          .motio-season-tree {
            animation: motioTreeBob 2.4s ease-in-out infinite;
          }
          .motio-season-flake {
            animation: motioFlake 2.2s ease-in-out infinite;
          }
          .motio-season-ny {
            animation: motioNyPulse 2.2s ease-in-out infinite;
          }
          .motio-season-spark,
          .motio-season-spark2 {
            animation: motioSparkSpin 1.8s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .motio-season-xmas,
            .motio-season-tree,
            .motio-season-flake,
            .motio-season-ny,
            .motio-season-spark,
            .motio-season-spark2 {
              animation: none !important;
            }
          }
        `}</style>
      )}
    </span>
  );
}

export const BRAND_NAME = "Motio2edit";
