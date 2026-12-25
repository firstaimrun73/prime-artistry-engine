/**
 * Unified Studio mode switch — Image | Video | 3D
 * Theme-aware (light/dark). Video active = crimson. 3D active = violet.
 */
import { cn } from "@/lib/utils";
import { Box, Image as ImageIcon, Video } from "lucide-react";
import { useTheme } from "@/lib/theme";

export type StudioMode = "image" | "video" | "3d";

const CRIMSON = "#DC143C";
const ORANGE = "#FF6A1A";
const VIOLET = "#7C3AED";

export function StudioModeSwitch({
  mode,
  onChange,
  className,
}: {
  mode: StudioMode;
  onChange: (mode: StudioMode) => void;
  className?: string;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const shellBorder =
    mode === "video"
      ? isDark
        ? "border-red-500/50 bg-black/40"
        : "border-red-500/40 bg-secondary/80"
      : mode === "3d"
        ? isDark
          ? "border-violet-500/50 bg-black/40"
          : "border-violet-500/40 bg-secondary/80"
        : isDark
          ? "border-white/15 bg-black/40"
          : "border-border bg-secondary/80";

  const inactive = isDark
    ? "text-white/70 hover:text-white"
    : "text-muted-foreground hover:text-foreground";

  const imageActive = isDark
    ? "bg-white text-black shadow-md"
    : "bg-background text-foreground shadow-sm border border-border";

  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center rounded-full border p-1 text-xs font-semibold shadow-md backdrop-blur-xl",
        shellBorder,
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
          "inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition-all duration-200 sm:px-4",
          mode === "image" ? imageActive : inactive,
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
          "inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition-all duration-200 sm:px-4",
          mode === "video" ? "text-white shadow-md" : inactive,
        )}
        style={mode === "video" ? { backgroundColor: CRIMSON } : undefined}
      >
        <Video className="h-3.5 w-3.5" />
        Video
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "3d"}
        onClick={() => onChange("3d")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition-all duration-200 sm:px-4",
          mode === "3d" ? "text-white shadow-md" : inactive,
        )}
        style={mode === "3d" ? { backgroundColor: VIOLET } : undefined}
      >
        <Box className="h-3.5 w-3.5" />
        3D
      </button>
    </div>
  );
}

export function studioAccent(mode: StudioMode): string {
  if (mode === "video") return CRIMSON;
  if (mode === "3d") return VIOLET;
  return ORANGE;
}
