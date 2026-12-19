
/**
 * Surgical UX patch applied after AiStudioWorkspace is assembled.
 * - Prompt grows up to 4 lines
 * - Enter = newline (Ctrl/Cmd+Enter generates)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/components/studio/AiStudioWorkspace.tsx");
let t = readFileSync(file, "utf8");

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
    const verticalPadding = 2;
    const minHeight = lineHeight + verticalPadding; // 1 line
    const maxHeight = lineHeight * 4 + verticalPadding; // 4 lines
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = \`\${nextHeight}px\`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);`;

if (!t.includes(oldEffect)) {
  if (t.includes("lineHeight * 4 + verticalPadding")) {
    console.log("prompt expand already patched");
  } else {
    console.error("Could not find prompt height effect to patch");
    process.exit(1);
  }
} else {
  t = t.replace(oldEffect, newEffect);
  console.log("patched: 4-line expand");
}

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

// Always allow multi-line wrap in the textarea
t = t.replace(
  `composing ? "whitespace-pre-wrap" : "whitespace-nowrap text-ellipsis overflow-hidden"`,
  `"whitespace-pre-wrap break-words"`,
);

// Keep the clean prompt placeholder.
// Do not append "(Enter = new line)".
t = t.replace(
  `placeholder={isVideo ? "Describe your video… (Enter = new line)" : "Describe your image… (Enter = new line)"}`,
  `placeholder={isVideo ? "Describe your video…" : "Describe your image…"}`,
);

writeFileSync(file, t);
console.log("Wrote", file, t.length, "chars");
