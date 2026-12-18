import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const b64 = readFileSync(join(root, "src/components/studio/_parts/AiStudioWorkspace.tsx.gz.b64"), "utf8").trim();
const buf = gunzipSync(Buffer.from(b64, "base64"));
writeFileSync(join(root, "src/components/studio/AiStudioWorkspace.tsx"), buf);
console.log("Assembled AiStudioWorkspace.tsx", buf.length, "bytes");
