/**
 * Surgical UX patches for AiStudioWorkspace after assemble:
 * - Prompt grows up to 4 lines
 * - Enter = newline (Ctrl/Cmd+Enter generates)
 * - Full-width (~90%) prompt text with edge fades; controls overlay edges
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/components/studio/AiStudioWorkspace.tsx");
let t = readFileSync(file, "utf8");

// --- 1) 4-line expand ---
const oldEffect = `  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 20;
    const maxHeight = lineHeight * 6 + 16;
    const minHeight = composing ? lineHeight * 2 + 16 : 40;
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = \`\${nextHeight}px\`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);`;

const newEffect = `  // Grow the prompt up to 4 visible lines; scroll after that.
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
  }, [prompt, composing]);`;

if (t.includes(oldEffect)) {
  t = t.replace(oldEffect, newEffect);
  console.log("patched: 4-line expand");
} else if (t.includes("lineHeight * 4 + verticalPadding")) {
  console.log("prompt expand already patched");
} else {
  console.error("Could not find prompt height effect to patch");
  process.exit(1);
}

// --- 2) Enter = newline ---
const oldKey = `              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}`;

const newKey = `              onKeyDown={(e) => {
                // Enter = new line. Only Generate button (or Ctrl/Cmd+Enter) starts a job.
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}`;

if (t.includes(oldKey)) {
  t = t.replace(oldKey, newKey);
  console.log("patched: Enter = newline");
} else if (t.includes("metaKey || e.ctrlKey")) {
  console.log("Enter handler already patched");
} else {
  console.error("Could not find Enter key handler to patch");
  process.exit(1);
}

t = t.replace(
  `composing ? "whitespace-pre-wrap" : "whitespace-nowrap text-ellipsis overflow-hidden"`,
  `"whitespace-pre-wrap break-words"`,
);

t = t.replace(
  `placeholder={isVideo ? "Describe your video…" : "Describe your image…"}`,
  `placeholder={isVideo ? "Describe your video… (Enter = new line)" : "Describe your image… (Enter = new line)"}`,
);

// --- 3) Full-width prompt (~90%) with edge fades + overlay controls ---
if (t.includes("pl-12 pr-[7.25rem]")) {
  console.log("full-width prompt already patched");
} else {
  const start = t.indexOf('<div className={cn("rounded-2xl border p-2", glass)}>');
  if (start < 0) {
    console.error("Could not find prompt glass container");
    process.exit(1);
  }
  const genEnd = t.indexOf("{composing && <span>Generate</span>}", start);
  if (genEnd < 0) {
    console.error("Could not find Generate label");
    process.exit(1);
  }
  const afterGen = t.indexOf("</div>", t.indexOf("</button>", genEnd));
  if (afterGen < 0) {
    console.error("Could not find grid close");
    process.exit(1);
  }
  const end = afterGen + "</div>".length;

  const replacement = `<div className={cn("relative rounded-2xl border p-2", glass)}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => onPickFiles(e.target.files)}
          />
          {/* Full-width prompt (~90% text). Edge controls overlay; soft fade at start/end. */}
          <div className="relative">
            <textarea
              ref={promptRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onFocus={() => setPromptFocused(true)}
              onBlur={() => setPromptFocused(false)}
              placeholder={isVideo ? "Describe your video… (Enter = new line)" : "Describe your image… (Enter = new line)"}
              rows={1}
              className={cn(
                "w-full resize-none rounded-xl border-0 bg-transparent py-2.5 text-sm leading-[22px] outline-none",
                "whitespace-pre-wrap break-words",
                "pl-12 pr-[7.25rem] sm:pr-[8.5rem]",
                isDark ? "placeholder:text-white/35" : "placeholder:text-foreground/45",
              )}
              style={{
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)",
                maskImage:
                  "linear-gradient(to right, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "absolute bottom-1 left-0 z-10 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition",
                uploadBtn,
              )}
              aria-label="Upload image or video"
            >
              <Upload className="h-4.5 w-4.5" />
            </button>
            <div className="absolute bottom-1 right-0 z-10 flex items-center gap-1.5">
              <VoiceInputButton
                disabled={generateBusy}
                onTranscript={(t) => {
                  setPrompt((prev) => (prev ? \`\${prev.trim()} \${t}\` : t));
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
          </div>`;

  t = t.slice(0, start) + replacement + t.slice(end);
  console.log("patched: full-width prompt + edge fades");
}

writeFileSync(file, t);
console.log("Wrote", file, t.length, "chars");
