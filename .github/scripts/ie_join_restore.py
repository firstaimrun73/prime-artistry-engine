#!/usr/bin/env python3
import base64, zlib, pathlib
parts = [pathlib.Path(f".github/scripts/ie_ui_part_{i}.b64").read_text().strip() for i in range(5)]
raw = zlib.decompress(base64.b64decode("".join(parts)))
pathlib.Path("src/components/editor/image/ImageEditor.tsx").write_bytes(raw)
print("restored", len(raw))
