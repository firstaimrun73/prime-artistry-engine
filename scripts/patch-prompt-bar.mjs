/**
 * Legacy patch for the gzipped AiStudioWorkspace parts.
 * No-op when the modular PromptBar workspace is in use.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/components/studio/AiStudioWorkspace.tsx");
if (!existsSync(file)) {
  console.log("patch-prompt-bar: no workspace file");
  process.exit(0);
}
const t = readFileSync(file, "utf8");
if (t.includes("composer/PromptBar") || t.includes('from "./composer/PromptBar"')) {
  console.log("patch-prompt-bar: modular PromptBar workspace — skipping legacy patches");
  process.exit(0);
}
console.log("patch-prompt-bar: legacy workspace present but patches retired; no changes");
