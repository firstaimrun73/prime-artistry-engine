/**
 * Floating glass "Try Something New" panel for Motio2edit Studio.
 * Tapping a sample writes into the same prompt state used by generation.
 * Collapsed by default so it never covers Generate / upload / mic.
 */
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EXAMPLE_PROMPTS, type Suggestion } from "@/lib/prompt-suggestions";
import { IMAGE_SAMPLES, type SampleItem } from "@/data/samples";

type Props = {
  /** Current workspace — filters sample relevance */
  mediaType: "image" | "video";
  /** Writes into the editor's real prompt state */
  onSelectPrompt: (prompt: string) => void;
  className?: string;
};

const VIDEO_HINTS: Suggestion[] = [
  {
    label: "Cinematic motion",
    prompt:
      "Gentle camera push-in, cinematic lighting, subtle motion in the scene, film grain, high detail",
  },
  {
    label: "Portrait animate",
    prompt:
      "Subtle natural head movement and breathing, soft eye blink, keep identity and clothing unchanged",
  },
  {
    label: "Landscape drift",
    prompt: "Slow parallax drift across the landscape, soft clouds moving, calm atmosphere",
  },
];

function sampleToSuggestion(s: SampleItem): Suggestion {
  return { label: s.title, prompt: s.prompt };
}

export function TrySomethingNewPanel({ mediaType, onSelectPrompt, className }: Props) {
  const [open, setOpen] = useState(false);

  const items = useMemo(() => {
    if (mediaType === "video") {
      return VIDEO_HINTS;
    }
    const fromCatalog = IMAGE_SAMPLES.filter((s) => s.editor === "image" && s.prompt)
      .slice(0, 8)
      .map(sampleToSuggestion);
    const fromExamples = EXAMPLE_PROMPTS.slice(0, 10);
    const seen = new Set<string>();
    const merged: Suggestion[] = [];
    for (const s of [...fromCatalog, ...fromExamples]) {
      const key = s.prompt.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(s);
      if (merged.length >= 12) break;
    }
    return merged;
  }, [mediaType]);

  const pick = (prompt: string) => {
    onSelectPrompt(prompt);
    setOpen(false);
  };

  return (
    <div
      className={cn(
        "pointer-events-auto fixed z-40",
        "bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] left-3",
        "sm:bottom-8 sm:left-5",
        "max-w-[min(20rem,calc(100vw-1.5rem))]",
        className,
      )}
    >
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold",
            "border border-primary/30 bg-card/80 text-foreground shadow-lg backdrop-blur-xl",
            "dark:bg-black/55 dark:border-primary/40",
            "hover:border-primary/60 hover:shadow-[0_8px_28px_-8px_color-mix(in_oklab,var(--primary)_45%,transparent)]",
            "transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          )}
          aria-expanded={false}
          aria-label="Try Something New — sample prompts"
        >
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
          Try Something New
          <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-2xl border border-border/60 shadow-2xl",
            "bg-card/90 backdrop-blur-2xl dark:bg-black/70 dark:border-white/10",
            "ring-1 ring-primary/15",
          )}
          role="dialog"
          aria-label="Sample prompts"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/40 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
              Try Something New
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              aria-label="Close samples"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="max-h-[min(40vh,16rem)] space-y-1 overflow-y-auto p-2">
            {items.map((item) => (
              <li key={item.label + item.prompt.slice(0, 24)}>
                <button
                  type="button"
                  onClick={() => pick(item.prompt)}
                  className={cn(
                    "w-full rounded-xl px-2.5 py-2 text-left transition",
                    "hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  )}
                >
                  <span className="block text-[12px] font-semibold text-foreground">{item.label}</span>
                  <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {item.prompt}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex w-full items-center justify-center gap-1 border-t border-border/40 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className="h-3.5 w-3.5" />
            Collapse
          </button>
        </div>
      )}
    </div>
  );
}
