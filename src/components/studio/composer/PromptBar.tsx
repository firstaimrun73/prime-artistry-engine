import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { Loader2, Mic, Sparkles, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAutosizeTextarea } from "./useAutosizeTextarea";

/**
 * [upload] [ prompt (1 → 4 lines) ] [mic] [Generate]
 *
 * - Plain <div>, no <form>, and NO key handler: Enter / Shift+Enter always
 *   insert a newline. The Generate button's onClick is the only thing that
 *   calls `onGenerate`.
 * - Suggestion chips only fill the text box.
 */
export function PromptBar({
  textareaRef,
  value,
  onChange,
  onGenerate,
  generating,
  accent,
  placeholder,
  suggestions,
  preview,
  onUpload,
  onClearPreview,
  listening,
  onMic,
}: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
  onGenerate: () => void;
  generating: boolean;
  accent: string;
  placeholder: string;
  suggestions: string[];
  preview: { url: string; kind: "image" | "video" } | null;
  onUpload: () => void;
  onClearPreview: () => void;
  listening: boolean;
  onMic: () => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  useAutosizeTextarea(textareaRef, value, 4);

  // Keep the bar above the on-screen keyboard — only nudges the page when the
  // bar would actually be covered; never forces a scroll to the bottom.
  const keepVisible = (delay: number) => {
    const el = textareaRef.current;
    if (!el) return () => {};
    const id = window.setTimeout(() => {
      const vv = window.visualViewport;
      const bar = barRef.current;
      if (!vv || !bar || document.activeElement !== el) return;
      const covered = bar.getBoundingClientRect().bottom - (vv.offsetTop + vv.height - 8);
      if (covered > 0) window.scrollBy({ top: covered, behavior: "auto" });
    }, delay);
    return () => window.clearTimeout(id);
  };

  // after a line is added the height eases for ~200ms, so check once it settles
  useEffect(() => keepVisible(220), [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const iconBtn =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-foreground/15 bg-foreground/5 text-foreground/70 transition-colors hover:bg-foreground/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/60";

  return (
    <div ref={barRef} className="rounded-2xl border border-foreground/12 bg-card/60 p-2 shadow-lg backdrop-blur-xl">
      {preview && (
        <div className="mb-2 flex items-center gap-2 px-1">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-foreground/10 bg-black/20">
            {preview.kind === "video" ? (
              <video src={preview.url} className="h-full w-full object-cover" muted playsInline />
            ) : (
              <img src={preview.url} alt="Reference" className="h-full w-full object-cover" />
            )}
          </div>
          <span className="min-w-0 flex-1 truncate text-xs text-foreground/60">Reference attached</span>
          <button type="button" onClick={onUpload} disabled={generating} className="rounded-full px-2 py-1 text-xs font-semibold text-foreground/70 hover:text-foreground disabled:opacity-50">
            Replace
          </button>
          <button type="button" onClick={onClearPreview} disabled={generating} aria-label="Remove reference" className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/60 hover:bg-foreground/10 disabled:opacity-50">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <button type="button" className={iconBtn} aria-label="Upload reference" onClick={onUpload} disabled={generating}>
          <Upload className="h-4 w-4" aria-hidden />
        </button>

        <textarea
          ref={textareaRef}
          value={value}
          rows={1}
          disabled={generating}
          placeholder={placeholder}
          aria-label="Prompt"
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => void keepVisible(350)}
          // No onKeyDown on purpose: Enter and Shift+Enter both insert a newline.
          className={cn(
            "block min-w-0 flex-1 resize-none bg-transparent px-1 py-2 text-base leading-6 text-foreground",
            "placeholder:text-foreground/40 focus:outline-none disabled:opacity-60",
            "transition-[height] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          )}
        />

        <button
          type="button"
          className={cn(iconBtn, listening && "animate-pulse text-white")}
          style={listening ? { backgroundColor: accent, borderColor: accent } : undefined}
          aria-label={listening ? "Stop voice input" : "Voice input"}
          aria-pressed={listening}
          onClick={onMic}
          disabled={generating}
        >
          <Mic className="h-4 w-4" aria-hidden />
        </button>

        <button
          type="button"
          aria-label="Generate"
          onClick={onGenerate}
          disabled={generating}
          style={{ backgroundColor: accent }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-md transition-transform active:scale-95 disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/60"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
        </button>
      </div>

      <div className="mt-1.5 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            disabled={generating}
            onClick={() => {
              onChange(s);
              const el = textareaRef.current;
              if (el) {
                el.focus({ preventScroll: true });
                requestAnimationFrame(() => el.setSelectionRange(s.length, s.length));
              }
            }}
            className="shrink-0 rounded-full border border-foreground/12 bg-foreground/5 px-3 py-1 text-[11px] text-foreground/70 hover:bg-foreground/10 hover:text-foreground disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}