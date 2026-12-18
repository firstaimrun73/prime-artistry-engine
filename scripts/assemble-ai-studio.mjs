/**
 * Assembles AiStudioWorkspace from parts (avoids oversized single-file git push).
 * Run from repo root: node scripts/assemble-ai-studio.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const partsDir = join(root, "src/components/studio/_parts");
const out = join(root, "src/components/studio/AiStudioWorkspace.tsx");

const parts = ["aws_part_0.txt", "aws_part_1.txt", "aws_part_2.txt", "aws_part_3.txt"];
let body = "";
for (const p of parts) {
  const fp = join(partsDir, p);
  if (!existsSync(fp)) {
    console.error("Missing part", fp);
    process.exit(1);
  }
  body += readFileSync(fp, "utf8");
}
writeFileSync(out, body);
console.log("Assembled AiStudioWorkspace.tsx", body.length, "chars");
