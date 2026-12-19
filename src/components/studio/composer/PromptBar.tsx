 
   
import {
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { Upload, X, Mic, Maximize2, Sparkles, Loader2 } from "lucide-react";

type PromptBarProps = {
  value: string;
  onChange: (value: string) => void;
  onGenerate: () => void;
  onUpload: () => void;
  onMic: () => void;
  onClearPreview: () => void;
  generating: boolean;
  listening: boolean;
  preview: { url: string; kind: "image" | "video" } | null;
  accent: string;
  placeholder: string;
  suggestions: string[];
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
};

export function PromptBar({
  value,
  onChange,
  onGenerate,
  onUpload,
  onMic,
  onClearPreview,
  generating,
  listening,
  preview,
  accent,
  placeholder,
  suggestions,
  textareaRef,
}: PromptBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [sixLines, setSixLines] = useState(false);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const expandedRef = useRef<HTMLTextAreaElement>(null);

  const measure = useCallback(() => {
    const mirror = mirrorRef.current;
    if (!mirror) return;

    const lines = mirror.querySelectorAll("[data-line]").length;
    setSixLines(lines >= 6);
  }, []);

  useLayoutEffect(() => {
    const mirror = mirrorRef.current;
    if (!mirror) return;

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(mirror);

    return () => observer.disconnect();
  }, [value, measure]);

  useLayoutEffect(() => {
    if (!expanded) return;
    expandedRef.current?.focus();
  }, [expanded]);

  const updatePrompt = (text: string) => {
    onChange(text);
  };

  const mirrorLines = value.split("\n");

  return (
    <>
      <div className="w-full rounded-3xl border border-white/10 bg-background/95 p-3 shadow-xl backdrop-blur-xl">

        {preview && (
          <div className="mb-3 flex items-center gap-2">
            {preview.kind === "image" ? (
              <img
                src={preview.url}
                alt="Reference"
                className="h-12 w-12 rounded-xl object-cover"
              />
            ) : (
              <video
                src={preview.url}
                muted
                className="h-12 w-12 rounded-xl object-cover"
              />
            )}
            <span className="flex-1 text-xs opacity-60">
              Reference attached
            </span>
            <button type="button" onClick={onClearPreview}>
              <X size={18} />
            </button>
          </div>
        )}

        {/* Full-width prompt */}
        <div className="relative w-full">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => updatePrompt(e.target.value)}
            rows={1}
            disabled={generating}
            placeholder={placeholder}
            aria-label="Describe your image or video"
            className="
              block w-full min-w-0
              min-h-[48px] max-h-[144px]
              resize-none overflow-y-auto
              bg-transparent
              px-2 py-2
              text-left text-base leading-6
              text-foreground
              placeholder:text-muted-foreground/60
              focus:outline-none
            "
            style={{
              boxSizing: "border-box",
              verticalAlign: "top",
              scrollbarWidth: "none",
            }}
          />

          {/* Hidden line measurement */}
          <div
            ref={mirrorRef}
            aria-hidden="true"
            className="
              pointer-events-none absolute left-2 right-2 top-0
              invisible whitespace-pre-wrap break-words
              text-base leading-6
            "
          >
            {mirrorLines.map((line, index) => (
              <div data-line key={index}>
                {line || "\u00A0"}
              </div>
            ))}
          </div>
        </div>

        {/* Controls below prompt */}
        <div className="mt-3 flex w-full items-center gap-2 border-t border-white/10 pt-3">

          <button
            type="button"
            onClick={onUpload}
            disabled={generating}
            aria-label="Upload"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10"
          >
            <Upload size={19} />
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              disabled={generating}
              aria-label="Clear prompt"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10"
            >
              <X size={18} />
            </button>
          )}

          <div className="flex-1" />

          {sixLines && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="flex h-10 items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 text-xs text-orange-400"
            >
              <Maximize2 size={15} />
              Expand
            </button>
          )}

          <button
            type="button"
            onClick={onMic}
            disabled={generating}
            aria-label="Microphone"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 ${
              listening ? "bg-orange-500 text-white animate-pulse" : ""
            }`}
          >
            <Mic size={19} />
          </button>

          <button
            type="button"
            onClick={onGenerate}
            disabled={generating}
            style={{ backgroundColor: accent }}
            className="flex h-11 shrink-0 items-center gap-2 rounded-full px-5 font-semibold text-white transition-all duration-200 active:scale-95 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Sparkles size={18} />
            )}
            Generate
          </button>
        </div>

        {!value && suggestions.length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onChange(suggestion)}
                className="shrink-0 rounded-full border border-white/10 px-3 py-2 text-xs opacity-70"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Expanded script editor */}
      {expanded && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md">
          <div className="flex h-[85dvh] w-full max-w-2xl flex-col rounded-3xl border border-white/10 bg-background p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-3 duration-200">

            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Your Script</h2>
                <p className="text-xs opacity-50">
                  Edit your complete prompt
                </p>
              </div>

              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close editor"
                className="rounded-full border border-white/10 p-2"
              >
                <X size={20} />
              </button>
            </div>

            <textarea
              ref={expandedRef}
              value={value}
              onChange={(e) => updatePrompt(e.target.value)}
              disabled={generating}
              className="min-h-0 flex-1 resize-none rounded-2xl border border-white/10 bg-transparent p-4 text-base leading-7 focus:outline-none"
              placeholder="Write your complete creative instructions..."
            />

            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-4 h-12 rounded-full font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              Done editing
            </button>
          </div>
        </div>
      )}
    </>
  );
}

      