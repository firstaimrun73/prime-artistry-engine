/**
 * Historically reassembled AiStudioWorkspace from gzipped parts.
 * The source of truth is now the modular file + composer/PromptBar.tsx.
 * Only rebuild from parts if the real workspace is missing or is a stub.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "src/components/studio/AiStudioWorkspace.tsx");

function isRealWorkspace(src) {
  return (
    src.includes("composer/PromptBar") ||
    (src.includes("PromptBar") && src.includes("ComposerControls")) ||
    (src.length > 8000 && src.includes("export function AiStudioWorkspace"))
  );
}

if (existsSync(target)) {
  const cur = readFileSync(target, "utf8");
  if (isRealWorkspace(cur)) {
    console.log(
      "assemble-ai-studio: keeping real AiStudioWorkspace.tsx (" +
        cur.length +
        " bytes) — not overwriting with parts",
    );
    process.exit(0);
  }
}

const dir = join(root, "src/components/studio/_parts");
const GOOD_COMMIT = "ccef73d36d2c4252a466790c084c94c20b5686c2";

function readLocalB64() {
  let b64 = "";
  for (let i = 0; i < 20; i++) {
    const fp = join(dir, `AiStudioWorkspace.tsx.gz.b64.${i}`);
    if (!existsSync(fp)) break;
    b64 += readFileSync(fp, "utf8").trim();
  }
  return b64;
}

async function fetchGoodB64() {
  let b64 = "";
  for (let i = 0; i < 20; i++) {
    const url = `https://raw.githubusercontent.com/firstaimrun73/prime-artistry-engine/${GOOD_COMMIT}/src/components/studio/_parts/AiStudioWorkspace.tsx.gz.b64.${i}`;
    const res = await fetch(url);
    if (!res.ok) break;
    b64 += (await res.text()).trim();
  }
  return b64;
}

function tryGunzip(b64) {
  return gunzipSync(Buffer.from(b64, "base64"));
}

let buf;
const local = readLocalB64();
try {
  if (!local) throw new Error("no local parts");
  buf = tryGunzip(local);
  console.log("Assembled from local parts", buf.length, "bytes");
} catch (e) {
  console.warn("Local parts failed:", e.message, "— fetching known-good commit");
  const good = await fetchGoodB64();
  buf = tryGunzip(good);
  console.log("Assembled from known-good commit", buf.length, "bytes");
}
writeFileSync(target, buf);
console.log("Wrote stub recovery AiStudioWorkspace.tsx");
