/**
 * Unified Studio mode switch — Image | Video
 * Theme-aware (light/dark). Video active = crimson.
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
        "inline-flex items-center rounded-full border p-1 text-xs font-semibold shadow-md backdrop-blur-xl",
        isDark
          ? isVideo
            ? "border-red-500/50 bg-black/40"
            : "border-white/15 bg-black/40"
          : isVideo
            ? "border-red-500/40 bg-secondary/80"
            : "border-border bg-secondary/80",
        className,
      )}
      role="tablist"
      aria-label="Studio mode"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "image"}
        onClick={() => onChange("image")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-all duration-200",
          mode === "image"
            ? isDark
              ? "bg-white text-black shadow-md"
              : "bg-background text-foreground shadow-sm border border-border"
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
          "inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-all duration-200",
          mode === "video"
            ? "text-white shadow-md"
            : isDark
              ? "text-white/70 hover:text-white"
              : "text-muted-foreground hover:text-foreground",
        )}
        style={mode === "video" ? { backgroundColor: CRIMSON } : undefined}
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
