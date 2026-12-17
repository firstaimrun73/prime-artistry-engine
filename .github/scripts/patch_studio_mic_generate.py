#!/usr/bin/env python3
"""Surgical AI Studio fixes: mic align, solid Generate, Discover contain, Instant Photoshopper card."""
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text(encoding="utf-8")
orig = t

old_mic = '<div style={{ gridArea: "mic" }} className="flex items-center justify-center">'
new_mic = (
    '{/* items-end keeps mic next to Generate when the prompt grows multi-line */}\n'
    '            <div style={{ gridArea: "mic" }} className="flex items-end justify-center self-end">'
)
if old_mic in t:
    t = t.replace(old_mic, new_mic, 1)
    print("mic: fixed")
elif "items-end justify-center self-end" in t:
    print("mic: already fixed")
else:
    raise SystemExit("mic: needle not found")

old_bg = 'backgroundColor: "var(--accent)",'
new_bg = (
    '// Solid brand orange in both light + dark (CSS --accent is washed out in white mode)\n'
    '                backgroundColor: "#FF6A1A",'
)
if old_bg in t:
    t = t.replace(old_bg, new_bg, 1)
    print("generate bg: fixed")
elif 'backgroundColor: "#FF6A1A"' in t:
    print("generate bg: already fixed")
else:
    raise SystemExit("generate bg: needle not found")

old_cls = (
    '"inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full '
    'text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"'
)
new_cls = (
    '"inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full '
    'text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60"'
)
if old_cls in t:
    t = t.replace(old_cls, new_cls, 1)
    print("generate class: fixed")
else:
    print("generate class: skip or already")

if "Open Instant Photoshopper" not in t:
    needle = (
        '        {showDiscover && (\n'
        '          <div className="mt-3 space-y-2">\n'
        '            <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Discover</p>'
    )
    insert = (
        '        {/* Instant Photoshopper - human edit entry (pre-login + signed-in) */}\n'
        '        <div\n'
        '          className={cn(\n'
        '            "mt-3 rounded-2xl border p-4",\n'
        '            isDark ? "border-white/10 bg-white/[0.04]" : "border-border bg-secondary/40",\n'
        '          )}\n'
        '        >\n'
        '          <p className="text-sm font-semibold">Instant Photoshopper</p>\n'
        '          <p className={cn("mt-1 text-xs leading-relaxed", muted)}>\n'
        '            Real human photo and video editing. Chat with an expert - admin confirms price before\n'
        '            work.\n'
        '          </p>\n'
        '          <Link\n'
        '            to="/instant-photoshopper"\n'
        '            className="mt-3 inline-flex rounded-xl bg-[#FF6A1A] px-3 py-2 text-xs font-semibold text-white"\n'
        '          >\n'
        '            Open Instant Photoshopper\n'
        '          </Link>\n'
        '        </div>\n'
        '\n'
        '        {showDiscover && (\n'
        '          <div className="mt-3 space-y-2">\n'
        '            <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Discover</p>'
    )
    if needle not in t:
        raise SystemExit("photoshopper card: needle not found")
    t = t.replace(needle, insert, 1)
    print("photoshopper card: fixed")
else:
    print("photoshopper card: already present")

old_img = (
    '                  <img\n'
    '                    src={d.url}\n'
    '                    alt={d.info}\n'
    '                    className="aspect-square h-full w-full object-cover"\n'
    '                    loading="lazy"\n'
    '                    onError={(e) => {\n'
    '                      const el = e.currentTarget;\n'
    '                      el.style.display = "none";\n'
    '                      const parent = el.parentElement;\n'
    '                      if (parent) parent.style.display = "none";\n'
    '                    }}\n'
    '                  />'
)
new_img = (
    '                  <div className="relative aspect-square w-full">\n'
    '                    <img\n'
    '                      src={d.url}\n'
    '                      alt={d.info}\n'
    '                      className="absolute inset-0 h-full w-full object-contain object-center"\n'
    '                      loading="lazy"\n'
    '                      onError={(e) => {\n'
    '                        const el = e.currentTarget;\n'
    '                        el.style.display = "none";\n'
    '                        const parent = el.closest("button");\n'
    '                        if (parent) parent.style.display = "none";\n'
    '                      }}\n'
    '                    />\n'
    '                  </div>'
)
if old_img in t:
    t = t.replace(old_img, new_img, 1)
    print("discover strip: fixed")
elif "object-contain object-center" in t:
    print("discover strip: already fixed")
else:
    print("discover strip: pattern mismatch")

if t == orig:
    print("NO CHANGES")
else:
    p.write_text(t, encoding="utf-8")
    print("WROTE", p, "bytes", len(t))
