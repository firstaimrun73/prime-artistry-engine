import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "src/components/studio/_parts");
let b64 = "";
for (let i = 0; i < 20; i++) {
  const fp = join(dir, `AiStudioWorkspace.tsx.gz.b64.${i}`);
  if (!existsSync(fp)) break;
  b64 += readFileSync(fp, "utf8").trim();
}
if (!b64) {
  console.error("No b64 parts found");
  process.exit(1);
}
const buf = gunzipSync(Buffer.from(b64, "base64"));
writeFileSync(join(root, "src/components/studio/AiStudioWorkspace.tsx"), buf);
console.log("Assembled AiStudioWorkspace.tsx", buf.length, "bytes from", b64.length, "b64 chars");
