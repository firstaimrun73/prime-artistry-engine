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
  onSubmit?: () => void;
  onGenerate?: () => void;
  busy?: boolean;
  generating?: boolean;
  isVideo?: boolean;
  listening?: boolean;
  onUploadClick?: () => void;
  onUpload?: () => void;
  onMicClick?: () => void;
  onMic?: () => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onFocusChange?: (focused: boolean) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  accent?: string;
  placeholder?: string;
  suggestions?: string[];
};

const LINE_HEIGHT = 22;
const PAD_TOP = 16;
const PAD_BOTTOM = 64;
const MAX_LINES = 5;

const MIN_H = LINE_HEIGHT + PAD_TOP + PAD_BOTTOM;
const MAX_H = LINE_HEIGHT * MAX_LINES + PAD_TOP + PAD_BOTTOM;

const ORANGE = "#ff6a1a";

const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const UploadIcon = () => (<Svg><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></Svg>);
const MicIcon = () => (<Svg><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></Svg>);
const ExpandIcon = () => (<Svg><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></Svg>);
const SparkIcon = () => (<Svg><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.7 1.8L21.5 17.5l-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" /></Svg>);
const CloseIcon = () => (<Svg><path d="M6 6l12 12" /><path d="M18 6L6 18" /></Svg>);
const Spinner = () => (<span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />);

function PromptBar({
  value,
  onChange,
  onSubmit,
  onGenerate,
  busy = false,
  generating = false,
  isVideo = false,
  listening = false,
  onUploadClick,
  onUpload,
  onMicClick,
  onMic,
  textareaRef,
  onFocusChange,
  onFocus,
  onBlur,
  accent,
  placeholder: placeholderProp,
}: PromptBarProps) {
  const submit = onSubmit ?? onGenerate ?? (() => {});
  const isBusy = busy || generating;
  const upload = onUploadClick ?? onUpload;
  const mic = onMicClick ?? onMic;
  const genAccent = accent || ORANGE;

  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = (textareaRef ?? innerRef) as RefObject<HTMLTextAreaElement | null>;

  const [scriptOpen, setScriptOpen] = useState(false);
  const hasText = value.trim().length > 0;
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

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(Math.max(el.scrollHeight, MIN_H), MAX_H);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > MAX_H ? "scroll" : "hidden";
    updateThumb();
  }, [value, ref, updateThumb]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") e.stopPropagation();
  }, []);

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

  const placeholder =
    placeholderProp || (isVideo ? "Describe your video…" : "Describe your image…");

  return (
    <>
      <style>{`
        .m2e-prompt-scroll { scrollbar-width: none; -ms-overflow-style: none; }
        .m2e-prompt-scroll::-webkit-scrollbar { display: none; }
        .m2e-script-scroll { scrollbar-width: thin; scrollbar-color: rgba(255,106,26,.85) transparent; }
        .m2e-script-scroll::-webkit-scrollbar { width: 3px; }
        .m2e-script-scroll::-webkit-scrollbar-thumb { background: rgba(255,106,26,.85); border-radius: 999px; }
        @keyframes m2e-bar-in {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .m2e-prompt-shell {
          animation: m2e-bar-in 0.35s cubic-bezier(0.22,1,0.36,1) both;
          border: 1px solid rgba(255,255,255,0.14);
          box-shadow: 0 12px 40px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08);
        }
        @supports (backdrop-filter: blur(20px)) or (-webkit-backdrop-filter: blur(20px)) {
          .m2e-prompt-shell { background: rgba(12,12,14,0.55) !important; }
        }
        @keyframes m2e-mic-pulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(255,106,26,.5); }
          50% { box-shadow: 0 0 0 8px rgba(255,106,26,0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .m2e-prompt-shell { animation: none; }
        }
      `}</style>

      <div
        className="m2e-prompt-shell relative w-full overflow-hidden rounded-[28px]"
        style={{
          background: "rgba(12,12,14,0.72)",
          WebkitBackdropFilter: "saturate(180%) blur(20px)",
          backdropFilter: "saturate(180%) blur(20px)",
        }}
      >
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onScroll={updateThumb}
          onFocus={() => { onFocusChange?.(true); onFocus?.(); }}
          onBlur={() => { onFocusChange?.(false); onBlur?.(); }}
          placeholder={placeholder}
          className="m2e-prompt-scroll block w-full resize-none bg-transparent text-[16px] text-white placeholder:text-white/40 outline-none whitespace-pre-wrap break-words"
          style={{
            minHeight: MIN_H,
            maxHeight: MAX_H,
            paddingTop: PAD_TOP,
            paddingBottom: PAD_BOTTOM,
            paddingLeft: 56,
            paddingRight: 118,
            lineHeight: `${LINE_HEIGHT}px`,
          }}
          rows={1}
        />

        {thumb.show && (
          <div aria-hidden className="pointer-events-none absolute right-1.5 top-0 bottom-0 w-1.5">
            <div className="absolute w-full rounded-full bg-white/25" style={{ top: thumb.top, height: thumb.height }} />
          </div>
        )}

        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 transition-opacity duration-300"
          style={{
            width: 64,
            height: PAD_BOTTOM + 2,
            opacity: hasText ? 1 : 0,
            background: "linear-gradient(to left, rgba(11,11,11,0) 0%, rgba(12,12,14,0.85) 70%)",
          }}
        />

        <button
          type="button"
          onClick={upload}
          aria-label="Upload reference"
          className="absolute bottom-[7px] left-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition duration-200 active:scale-95 hover:bg-white/15"
        >
          <UploadIcon />
        </button>

        <div className="absolute bottom-[7px] right-2 flex items-center gap-2">
          {hasText && (
            <button
              type="button"
              onClick={() => setScriptOpen(true)}
              aria-label="Open script mode"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition duration-200 active:scale-95 hover:bg-white/15"
            >
              <ExpandIcon />
            </button>
          )}

          <button
            type="button"
            onClick={mic}
            aria-label={listening ? "Stop dictation" : "Start dictation"}
            aria-pressed={listening}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition duration-200 active:scale-95 hover:bg-white/15"
            style={listening ? { animation: "m2e-mic-pulse 1.2s infinite", borderColor: genAccent } : undefined}
          >
            <MicIcon />
          </button>

          <button
            type="button"
            onClick={() => { if (!isBusy) submit(); }}
            disabled={isBusy}
            aria-label="Generate"
            className="flex h-10 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold text-white shadow-lg transition duration-200 active:scale-95 disabled:opacity-70 sm:px-5"
            style={{ background: genAccent, boxShadow: `0 6px 20px ${genAccent}59` }}
          >
            {isBusy ? <Spinner /> : <SparkIcon />}
            <span className="hidden sm:inline">Generate</span>
          </button>
        </div>
      </div>

      {scriptOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Script mode"
            className="fixed inset-0 z-[100] flex flex-col p-4"
            style={{
              background: "rgba(12,12,14,0.92)",
              WebkitBackdropFilter: "blur(24px)",
              backdropFilter: "blur(24px)",
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScriptOpen(false)}
                  aria-label="Close script mode"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition active:scale-95"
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
                className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition active:scale-95"
              >
                Done
              </button>
            </div>
            <textarea
              autoFocus
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Write your full script or prompt here…"
              className="m2e-script-scroll w-full flex-1 resize-none rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[16px] leading-7 text-white placeholder:text-white/40 outline-none whitespace-pre-wrap break-words focus:border-white/25"
            />
            <button
              type="button"
              onClick={() => {
                if (isBusy) return;
                setScriptOpen(false);
                submit();
              }}
              disabled={isBusy}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full text-base font-semibold text-white disabled:opacity-70 transition active:scale-[0.98]"
              style={{ background: genAccent }}
            >
              {isBusy ? <Spinner /> : <SparkIcon />}
              Generate
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

export default PromptBar;
export { PromptBar };
