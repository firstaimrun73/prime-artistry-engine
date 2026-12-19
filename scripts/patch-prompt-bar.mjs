/**
 * Surgical UX patches for AiStudioWorkspace after assemble:
 * - Prompt grows up to 5 lines, then scroll
 * - Enter = newline (Ctrl/Cmd+Enter generates)
 * - Full-width text; controls in a row UNDER the text (never overlay)
 * - Script mode: expand to edit long prompts fully
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/components/studio/AiStudioWorkspace.tsx");
let t = readFileSync(file, "utf8");

// --- 0) script mode state ---
if (!t.includes("const [scriptMode, setScriptMode]")) {
  const needle = `  const [promptFocused, setPromptFocused] = useState(false);`;
  if (!t.includes(needle)) {
    console.error("Could not find promptFocused state");
    process.exit(1);
  }
  t = t.replace(
    needle,
    `  const [promptFocused, setPromptFocused] = useState(false);
  const [scriptMode, setScriptMode] = useState(false);
  const scriptRef = useRef<HTMLTextAreaElement>(null);`,
  );
  console.log("patched: scriptMode state");
} else {
  console.log("scriptMode state already present");
}

// --- 1) 5-line expand ---
const oldEffects = [
  `  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 20;
    const maxHeight = lineHeight * 6 + 16;
    const minHeight = composing ? lineHeight * 2 + 16 : 40;
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = \`\${nextHeight}px\`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);`,
  `  // Grow the prompt up to 4 visible lines; scroll after that.
  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;
    const lineHeight = 22;
    const verticalPadding = 16;
    const minHeight = lineHeight + verticalPadding; // 1 line
    const maxHeight = lineHeight * 4 + verticalPadding; // 4 lines
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = \`\${nextHeight}px\`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);`,
];

const newEffect = `  // Grow the prompt up to 5 visible lines; scroll after that. Script mode shows full text.
  useEffect(() => {
    if (scriptMode) return;
    const el = promptRef.current;
    if (!el) return;
    const lineHeight = 22;
    const verticalPadding = 16;
    const minHeight = lineHeight + verticalPadding;
    const maxHeight = lineHeight * 5 + verticalPadding; // 5 lines
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = \`\${nextHeight}px\`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing, scriptMode]);`;

let effectDone = false;
for (const oe of oldEffects) {
  if (t.includes(oe)) {
    t = t.replace(oe, newEffect);
    effectDone = true;
    console.log("patched: 5-line expand");
    break;
  }
}
if (!effectDone) {
  if (t.includes("lineHeight * 5 + verticalPadding")) {
    console.log("5-line expand already patched");
  } else {
    console.error("Could not find prompt height effect to patch");
    process.exit(1);
  }
}

// --- 2) Enter = newline ---
const oldKey = `              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}`;

if (t.includes(oldKey)) {
  t = t.replace(
    oldKey,
    `              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}`,
  );
  console.log("patched: Enter = newline");
} else if (t.includes('e.key === "Enter" && (e.metaKey || e.ctrlKey)')) {
  console.log("Enter handler already patched");
} else {
  console.log("Enter handler: will set in layout block");
}

t = t.replace(
  `composing ? "whitespace-pre-wrap" : "whitespace-nowrap text-ellipsis overflow-hidden"`,
  `"whitespace-pre-wrap break-words"`,
);

t = t.replace(
  `placeholder={isVideo ? "Describe your video…" : "Describe your image…"}`,
  `placeholder={isVideo ? "Describe your video… (Enter = new line)" : "Describe your image… (Enter = new line)"}`,
);

// --- 3) Stacked full-width + controls under text + script mode ---
if (t.includes('data-prompt-layout="stacked"')) {
  console.log("stacked prompt already patched");
} else {
  let start = t.indexOf('<div className={cn("relative rounded-2xl border p-2", glass)}>');
  if (start < 0) {
    start = t.indexOf('<div className={cn("rounded-2xl border p-2", glass)}>');
  }
  if (start < 0) {
    console.error("Could not find prompt glass container");
    process.exit(1);
  }
  const genEnd = t.indexOf("{composing && <span>Generate</span>}", start);
  if (genEnd < 0) {
    console.error("Could not find Generate label");
    process.exit(1);
  }
  let end = t.indexOf("</div>", t.indexOf("</button>", genEnd));
  const hint = t.indexOf("{(refs.length > 0 || !user) && (", start);
  if (hint > start) {
    end = t.lastIndexOf("</div>", hint);
  }

  const replacement = `<div className={cn("rounded-2xl border p-2", glass)} data-prompt-layout="stacked">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => onPickFiles(e.target.files)}
          />
          {/* Full-width text. Controls always UNDER the text so nothing is clipped. */}
          <textarea
            ref={promptRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value.slice(0, 50000))}
            onFocus={() => setPromptFocused(true)}
            onBlur={() => setPromptFocused(false)}
            placeholder={isVideo ? "Describe your video… (Enter = new line)" : "Describe your image… (Enter = new line)"}
            rows={1}
            maxLength={50000}
            className={cn(
              "w-full resize-none rounded-xl border-0 bg-transparent px-2 py-2 text-sm leading-[22px] outline-none",
              "whitespace-pre-wrap break-words",
              isDark ? "placeholder:text-white/35" : "placeholder:text-foreground/45",
            )}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (!generateBusy) void runGenerate();
              }
            }}
          />
          {/* Buttons row — always below the text */}
          <div className="mt-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition",
                uploadBtn,
              )}
              aria-label="Upload image or video"
            >
              <Upload className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setScriptMode(true)}
              className={cn(
                "inline-flex h-10 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition",
                isDark
                  ? "border-white/15 text-white/80 hover:bg-white/10"
                  : "border-border text-foreground/80 hover:bg-muted",
              )}
              aria-label="Open script mode"
              title="Script mode — full prompt editor"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Script</span>
            </button>
            <div className="min-w-0 flex-1" />
            <VoiceInputButton
              disabled={generateBusy}
              onTranscript={(tx) => {
                setPrompt((prev) => {
                  const next = prev ? \`\${prev.trim()} \${tx}\` : tx;
                  return next.slice(0, 50000);
                });
                setPromptFocused(true);
              }}
            />
            <button
              type="button"
              style={{ backgroundColor: "#FF6A1A" }}
              disabled={generateBusy}
              onClick={() => void runGenerate()}
              aria-label="Generate"
              className={cn(
                "inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60",
                composing ? "px-4" : "w-10",
              )}
            >
              {(isVideo ? generatingVideo : activeImageJobs > 0) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {composing && <span>Generate</span>}
            </button>
          </div>
          {scriptMode && (
            <div
              className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3 sm:items-center"
              role="dialog"
              aria-modal="true"
              aria-label="Script mode"
              onClick={() => setScriptMode(false)}
            >
              <div
                className={cn(
                  "flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl",
                  isDark ? "border-white/10 bg-[#161412] text-[#F5F1EC]" : "border-border bg-background text-foreground",
                )}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">Script mode</p>
                    <p className={cn("text-[11px]", muted)}>Full prompt — edit freely, then Done</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScriptMode(false)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-semibold",
                      isDark ? "bg-white/10 hover:bg-white/15" : "bg-muted hover:bg-muted/80",
                    )}
                  >
                    Done
                  </button>
                </div>
                <textarea
                  ref={scriptRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value.slice(0, 50000))}
                  autoFocus
                  maxLength={50000}
                  className={cn(
                    "min-h-[40vh] flex-1 resize-none bg-transparent px-4 py-3 text-sm leading-relaxed outline-none",
                    isDark ? "placeholder:text-white/35" : "placeholder:text-foreground/45",
                  )}
                  placeholder="Write your full prompt here…"
                />
                <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
                  <span className={cn("text-[11px]", muted)}>
                    {prompt.length.toLocaleString()} / 50,000
                  </span>
                  <button
                    type="button"
                    style={{ backgroundColor: "#FF6A1A" }}
                    disabled={generateBusy}
                    onClick={() => {
                      setScriptMode(false);
                      void runGenerate();
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    Generate
                  </button>
                </div>
              </div>
            </div>
          )}`;

  t = t.slice(0, start) + replacement + t.slice(end + 6);
  console.log("patched: stacked full-width + script mode");
}

writeFileSync(file, t);
console.log("Wrote", file, t.length, "chars");
