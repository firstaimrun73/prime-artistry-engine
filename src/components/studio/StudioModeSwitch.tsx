/**
 * Unified Studio mode switch — Image (primary orange) | Video (crimson).
 */
import { cn } from "@/lib/utils";
import { Image as ImageIcon, Video } from "lucide-react";

export type StudioMode = "image" | "video";

const CRIMSON = "#DC143C";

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
        "inline-flex items-center rounded-full border p-0.5 text-xs font-semibold shadow-sm backdrop-blur-md",
        isVideo
          ? "border-[#DC143C]/40 bg-[#DC143C]/10"
          : "border-border/50 bg-card/70",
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
          "inline-flex items-center gap-1 rounded-full px-3 py-1.5 transition",
          mode === "image"
            ? "bg-[#FF5A1F] text-white shadow"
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
          "inline-flex items-center gap-1 rounded-full px-3 py-1.5 transition",
          mode === "video"
            ? "text-white shadow"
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
  return mode === "video" ? CRIMSON : "#FF5A1F";
}
