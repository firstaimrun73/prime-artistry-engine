/**
 * Unified Studio mode switch — Image | Video
 * Glassy, high-contrast, black & white base with accent on active.
 * Video active = crimson red as requested.
 */
import { cn } from "@/lib/utils";
import { Image as ImageIcon, Video } from "lucide-react";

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

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border p-1 text-xs font-semibold shadow-lg backdrop-blur-xl",
        isVideo
          ? "border-red-500/50 bg-black/40"
          : "border-white/15 bg-black/40",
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
            ? "bg-white text-black shadow-md"
            : "text-white/70 hover:text-white",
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
            : "text-white/70 hover:text-white",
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
