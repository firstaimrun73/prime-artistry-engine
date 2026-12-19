/**
 * PromptBar.tsx  — drop-in prompt bar for Motio2edit AI Studio
 *
 * - Enter = new line (Ctrl/Cmd + Enter = Generate)
 * - Grows up to 3 lines, then scrolls with a tiny visible scrollbar
 * - Text runs full width, BEHIND the mic / expander / Generate buttons
 * - Buttons float over the bar (part of the bar) with a soft fade at the corner
 * - Expander button appears only when there is text and opens Script mode
 * - Generate button is filled orange
 *
 * Put this file at: src/components/studio/PromptBar.tsx
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

type PromptBarProps = {
  value: string;
  onChange: (next: string) => void;
  /** Called by the Generate button and Ctrl/Cmd+Enter */
  onSubmit: () => void;
  busy?: boolean;
  isVideo?: boolean;
  listening?: boolean;
  onUploadClick?: () => void;
  onMicClick?: () => void;
  /** Optional: pass your existing promptRef so other code can still focus it */
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
};

const LINE_HEIGHT = 22; // px
const PAD_Y = 16; // px top + bottom inside the textarea
const MAX_LINES = 3;
const MIN_H = LINE_HEIGHT + PAD_Y * 2; // 54px (fits the 40px buttons)
const MAX_H = LINE_HEIGHT * MAX_LINES + PAD_Y * 2; // 98px

const BAR_BG = "#0b0b0b";
const ORANGE = "#ff6a1a";

/* ---------- tiny inline icons (no extra dependency) ---------- */
const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const UploadIcon = () => (
  <Svg>
    <path d="M12 16V4" />
    <path d="m7 9 5-5 5 5" />
    <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
  </Svg>
);

const MicIcon = () => (
  <Svg>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
  </Svg>
);

const ExpandIcon = () => (
  <Svg>
    <path d="M15 3h6v6" />
    <path d="M9 21H3v-6" />
    <path d="M21 3l-7 7" />
    <path d="M3 21l7-7" />
  </Svg>
);

const SparkIcon = () => (
  <Svg>
    <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
    <path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" />
  </Svg>
);

const CloseIcon = () => (
  <Svg>
    <path d="M6 6l12 12" />
    <path d="M18 6L6 18" />
  </Svg>
);

const Spinner = () => (
  <span
    className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
    aria-hidden="true"
  />
);

export default function PromptBar({
  value,
  onChange,
  onSubmit,
  busy = false,
  isVideo = false,
  listening = false,
  onUploadClick,
  onMicClick,
  textareaRef,
}: PromptBarProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = (textareaRef ?? innerRef) as RefObject<HTMLTextAreaElement | null>;
  const [scriptOpen, setScriptOpen] = useState(false);
  const hasText = value.trim().length > 0;

  /* ---- custom tiny scroll indicator (always visible on phones) ---- */
  const [thumb, setThumb] = useState({ show: false, top: 0, height: 0 });
  const updateThumb = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1) {
      setThumb((t) => (t.show ? { show: false, top: 0, height: 0 } : t));
      return;
    }
    const trackTop = 10;
    const trackH = clientHeight - 20;
    const h = Math.max(16, (clientHeight / scrollHeight) * trackH);
    const top = trackTop + (scrollTop / (scrollHeight - clientHeight)) * (trackH - h);
    setThumb({ show: true, top, height: h });
  }, [ref]);

  /* ---- auto-grow: 1 line -> 3 lines, then scroll ---- */
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(Math.max(el.scrollHeight, MIN_H), MAX_H);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > MAX_H ? "scroll" : "hidden";
    updateThumb();
  }, [value, ref, updateThumb]);

  /* ---- Enter = new line (browser default). Ctrl/Cmd+Enter = Generate ---- */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter") {
        // Plain Enter = new line. Stop it reaching any parent/window handler.
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        if (e.metaKey || e.ctrlKey) {
          e.preventDefault();
          if (!busy) onSubmit();
        }
      }
    },
    [busy, onSubmit],
  );

  const stopEnter = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
    }
  }, []);

  /* ---- script mode: Esc closes, page scroll locked ---- */
  useEffect(() => {
    if (!scriptOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setScriptOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [scriptOpen]);

  const placeholder = isVideo ? "Describe your video…" : "Describe your image…";

  return (
    <>
      {/* tiny but visible scrollbar */}
      <style>{`
        .m2e-prompt-scroll { scrollbar-width: none; -ms-overflow-style: none; }
        .m2e-prompt-scroll::-webkit-scrollbar { display: none; }
        .m2e-script-scroll { scrollbar-width: thin; scrollbar-color: rgba(255,106,26,.85) transparent; }
        .m2e-script-scroll::-webkit-scrollbar { width: 3px; }
        .m2e-script-scroll::-webkit-scrollbar-thumb { background: rgba(255,106,26,.85); border-radius: 999px; }
        @keyframes m2e-mic-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(255,106,26,.5); } 50% { box-shadow: 0 0 0 8px rgba(255,106,26,0); } }
      `}</style>

      <div
        className="relative w-full overflow-hidden rounded-[28px] border border-white/10"
        style={{ background: BAR_BG }}
      >
        {/* TEXT LAYER (back) — full width, text runs behind the buttons */}
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onKeyPress={stopEnter}
          onKeyUp={stopEnter}
          onScroll={updateThumb}
          rows={1}
          enterKeyHint="enter"
          placeholder={placeholder}
          spellCheck
          className="m2e-prompt-scroll block w-full resize-none bg-transparent text-[16px] text-white placeholder:text-white/40 outline-none whitespace-pre-wrap break-words"
          style={{
            lineHeight: `${LINE_HEIGHT}px`,
            paddingTop: PAD_Y,
            paddingBottom: PAD_Y,
            paddingLeft: 64, // clears the upload button on the left
            paddingRight: 12,
            minHeight: MIN_H,
            maxHeight: MAX_H,
          }}
        />

        {/* SCROLL THUMB — tiny, visible, only when text overflows */}
        {thumb.show && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[3px] w-[3px] rounded-full"
            style={{ top: thumb.top, height: thumb.height, background: ORANGE, zIndex: 5 }}
          />
        )}

        {/* FADE LAYER — soft fade where text slides under the buttons */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 transition-opacity duration-300"
          style={{
            width: 170,
            height: MIN_H + 2,
            opacity: hasText ? 1 : 0,
            background: `linear-gradient(to right, rgba(11,11,11,0) 0%, rgba(11,11,11,.9) 45%, ${BAR_BG} 100%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 transition-opacity duration-300"
          style={{
            width: 64,
            height: MIN_H + 2,
            opacity: hasText ? 1 : 0,
            background: `linear-gradient(to left, rgba(11,11,11,0) 0%, ${BAR_BG} 70%)`,
          }}
        />

        {/* BUTTON LAYER (front) — overlays the bar, bottom aligned */}
        <button
          type="button"
          onClick={onUploadClick}
          aria-label="Upload reference"
          className="absolute bottom-[7px] left-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition active:scale-95"
        >
          <UploadIcon />
        </button>

        <div className="absolute bottom-[7px] right-2 flex items-center gap-2">
          {hasText && (
            <button
              type="button"
              onClick={() => setScriptOpen(true)}
              aria-label="Open script mode"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition active:scale-95"
            >
              <ExpandIcon />
            </button>
          )}

          <button
            type="button"
            onClick={onMicClick}
            aria-label={listening ? "Stop dictation" : "Start dictation"}
            aria-pressed={listening}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition active:scale-95"
            style={listening ? { animation: "m2e-mic-pulse 1.2s infinite", borderColor: ORANGE } : undefined}
          >
            <MicIcon />
          </button>

          <button
            type="button"
            onClick={() => !busy && onSubmit()}
            disabled={busy}
            aria-label="Generate"
            className="flex h-10 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold text-white shadow-lg transition active:scale-95 disabled:opacity-70 sm:px-5"
            style={{ background: ORANGE, boxShadow: "0 6px 18px rgba(255,106,26,.35)" }}
          >
            {busy ? <Spinner /> : <SparkIcon />}
            <span className="hidden sm:inline">Generate</span>
          </button>
        </div>
      </div>

      {/* SCRIPT MODE — full-screen editor on the same prompt state */}
      {scriptOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Script mode"
            className="fixed inset-0 z-[100] flex flex-col p-4"
            style={{ background: BAR_BG }}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScriptOpen(false)}
                  aria-label="Close script mode"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white"
                >
                  <CloseIcon />
                </button>
                <div className="leading-tight">
                  <div className="text-sm font-semibold text-white">Script mode</div>
                  <div className="text-xs text-white/50">{value.length} characters</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScriptOpen(false)}
                className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white"
              >
                Done
              </button>
            </div>

            <textarea
              autoFocus
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (!busy) {
                    setScriptOpen(false);
                    onSubmit();
                  }
                }
              }}
              placeholder="Write your full script or prompt here…"
              className="m2e-script-scroll w-full flex-1 resize-none rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[16px] leading-7 text-white placeholder:text-white/40 outline-none whitespace-pre-wrap break-words focus:border-white/25"
            />

            <button
              type="button"
              onClick={() => {
                if (busy) return;
                setScriptOpen(false);
                onSubmit();
              }}
              disabled={busy}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full text-base font-semibold text-white disabled:opacity-70"
              style={{ background: ORANGE }}
            >
              {busy ? <Spinner /> : <SparkIcon />}
              Generate
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
