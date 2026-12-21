/**
 * Unified Studio mode switch — Image | Video
 * Liquid glass track + sliding pill (iOS-style).
 */
import { cn } from "@/lib/utils";
import { Image as ImageIcon, Video } from "lucide-react";
import { useTheme } from "@/lib/theme";

export type StudioMode = "image" | "video";

const CRIMSON = "#DC143C";
const ORANGE = "#FF6A1A";

export function StudioModeSwitch({
  mode,
  onChange,
  className,
}: {
  mode: StudioMode;
  onChange: (mode: StudioMode) => void;
  className?: string;
}) {
  const isVideo = mode === "video";
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div
      className={cn(
        "relative inline-flex items-center rounded-full border p-1 text-xs font-semibold shadow-lg",
        "backdrop-blur-2xl supports-[backdrop-filter]:bg-white/10",
        isDark
          ? isVideo
            ? "border-red-500/40 bg-black/35"
            : "border-white/15 bg-black/35"
          : isVideo
            ? "border-red-500/30 bg-white/60"
            : "border-border/60 bg-white/70",
        className,
      )}
      role="tablist"
      aria-label="Studio mode"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-1 left-1 z-0 w-[calc(50%-4px)] rounded-full shadow-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isVideo ? "translateX(100%)" : "translateX(0)",
          background: isVideo
            ? CRIMSON
            : isDark
              ? "#fff"
              : "hsl(var(--background))",
          boxShadow: isVideo
            ? "0 8px 24px rgba(220,20,60,0.35)"
            : "0 6px 18px rgba(0,0,0,0.12)",
        }}
      />

      <button
        type="button"
        role="tab"
        aria-selected={mode === "image"}
        onClick={() => onChange("image")}
        className={cn(
          "relative z-10 inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors duration-200",
          mode === "image"
            ? isDark
              ? "text-black"
              : "text-foreground"
            : isDark
              ? "text-white/70 hover:text-white"
              : "text-muted-foreground hover:text-foreground",
        )}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        Image
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "video"}
        onClick={() => onChange("video")}
        className={cn(
          "relative z-10 inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors duration-200",
          mode === "video"
            ? "text-white"
            : isDark
              ? "text-white/70 hover:text-white"
              : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Video className="h-3.5 w-3.5" />
        Video
      </button>
    </div>
  );
}

export function studioAccent(mode: StudioMode): string {
  return mode === "video" ? CRIMSON : ORANGE;
}
