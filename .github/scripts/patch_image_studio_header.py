#!/usr/bin/env python3
from pathlib import Path
import re
import sys

path = Path("src/components/editor/image/ImageEditor.tsx")
text = path.read_text()
if "export function ImageEditor" not in text or len(text) < 20000:
    print("ABORT broken", len(text)); sys.exit(1)
if "PLACEHOLDER" in text or "RESTORE IN PROGRESS" in text:
    print("ABORT placeholder"); sys.exit(1)
orig = text

text, n = re.subn(
    r'(<p className="text-\[10px\] font-semibold uppercase tracking-\[0\.16em\] text-muted-foreground">\s*Motio2edit\s*</p>\s*)'
    r'<div className="flex flex-wrap items-center gap-1\.5">\s*'
    r'<h1 className="text-base font-extrabold tracking-tight sm:text-lg">\s*'
    r'<span className="text-foreground">Image</span>\{" "}\s*'
    r'<span className="text-\[#FF5A1F\]">Studio</span>\s*'
    r'</h1>',
    r'<p className="truncate text-sm font-semibold tracking-tight text-foreground">Motio2edit</p>\n'
    r'                <div className="flex flex-wrap items-center gap-1.5">\n'
    r'                  <Link to="/pricing" className="text-xs font-semibold text-[#FF5A1F] underline-offset-2 hover:underline">Upgrade</Link>',
    text,
    count=1,
)
print("title", n)

text, n = re.subn(
    r'(<span className="relative inline-block">)\s*'
    r'<button\s+type="button"\s+onClick=\{\(\) => setTierMenuOpen\(\(o\) => !o\)\}[\s\S]*?'
    r'<ChevronDown className="h-3\.5 w-3\.5 opacity-70" />\s*'
    r'</button>\s*'
    r'(\{tierMenuOpen && \()',
    r'\1\n                    \2',
    text,
    count=1,
)
print("hide standard btn", n)

text = text.replace(
    'className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-border/40 pb-2"',
    'className="mb-1.5 flex shrink-0 items-center justify-between gap-1.5"',
)
print("slim headers")

text, n = re.subn(
    r'\{!isAdmin && \(\s*'
    r'<div className="flex flex-col items-end rounded-xl border border-border/50 bg-card/60 px-2\.5 py-1 backdrop-blur-sm leading-tight">\s*'
    r'<span className="text-\[9px\] font-semibold uppercase tracking-wide text-muted-foreground">Balance</span>\s*'
    r'<span className="text-xs font-bold tabular-nums text-foreground sm:text-sm">\s*'
    r'\{profile\?\.credits \?\? 0\} <span className="font-medium text-muted-foreground">credits</span>\s*'
    r'</span>\s*'
    r'</div>\s*'
    r'\)\}',
    '{!isAdmin && (\n'
    '                <button\n'
    '                  type="button"\n'
    '                  onClick={() => { window.location.href = "/dashboard"; }}\n'
    '                  className="inline-flex min-w-[2rem] items-center justify-center rounded-full border border-border/50 bg-secondary/50 px-2 py-0.5 text-xs font-bold tabular-nums text-foreground"\n'
    '                  aria-label={`${profile?.credits ?? 0} credits`}\n'
    '                  title="Credits"\n'
    '                >\n'
    '                  {profile?.credits ?? 0}\n'
    '                </button>\n'
    '              )}',
    text,
    count=1,
)
print("balance", n)

text, n = re.subn(
    r'\{/\* [^\n]*UPGRADE / CHARGE[^\n]*\*/\}\s*'
    r'<div className="mt-2 flex shrink-0 items-center justify-between gap-2 text-xs sm:text-sm">\s*'
    r'<Link to="/pricing"[^>]*>\s*Upgrade\s*</Link>\s*'
    r'<span className="rounded-full border border-border/50 bg-card/50 px-2\.5 py-1 font-medium tabular-nums text-muted-foreground backdrop-blur-sm">\s*'
    r'Charge: <span className="text-foreground">\{cost\}</span> credits\s*'
    r'</span>\s*'
    r'</div>',
    '{/* STANDARD / CHARGE */}\n'
    '          <div className="relative mt-1.5 flex shrink-0 items-center justify-between gap-2 text-xs sm:text-sm">\n'
    '            <button\n'
    '              type="button"\n'
    '              onClick={() => setTierMenuOpen((o) => !o)}\n'
    '              className={cn(\n'
    '                "inline-flex items-center gap-0.5 rounded-lg border border-border/50 bg-card/60 px-2 py-1 text-xs font-semibold backdrop-blur-md",\n'
    '                studioTier === "premium" && "border-[#D4AF37]/40 text-[#E8C547]",\n'
    '                studioTier === "pro" && "border-orange-500/30 text-orange-600 dark:text-orange-400",\n'
    '                studioTier === "standard" && "text-[#FF5A1F]",\n'
    '              )}\n'
    '              aria-haspopup="listbox"\n'
    '              aria-expanded={tierMenuOpen}\n'
    '            >\n'
    '              {expLabel}\n'
    '              <ChevronDown className="h-3.5 w-3.5 opacity-70" />\n'
    '            </button>\n'
    '            <span className="rounded-full border border-border/50 bg-card/50 px-2.5 py-1 font-medium tabular-nums text-muted-foreground backdrop-blur-sm">\n'
    '              Charge: <span className="text-foreground">{cost}</span> credits\n'
    '            </span>\n'
    '          </div>',
    text,
    count=1,
)
print("UC", n)

text, n = re.subn(
    r'(<StudioBackLink className="[^"]*" />)\s*'
    r'<span className="text-\[11px\] font-semibold uppercase tracking-\[0\.14em\] text-muted-foreground">Motio2edit</span>\s*'
    r'<h1 className="truncate text-base font-extrabold tracking-tight">\s*'
    r'<span className="text-foreground">Image</span>\{" "}\s*'
    r'<span className="text-\[#FF5A1F\]">Studio</span>\s*'
    r'</h1>',
    r'\1\n              <span className="truncate text-sm font-semibold text-foreground">Motio2edit</span>',
    text,
    count=1,
)
print("result header", n)

text = text.replace(
    'className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden px-3 py-2 sm:px-4 sm:py-3"',
    'className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-hidden px-3 py-2 sm:px-4 sm:py-3"',
)

if "ImageStudioWeeklyCarousel" not in text:
    text = text.replace(
        'import { InspirationTagline } from "@/components/editor/image/InspirationTagline";',
        'import { InspirationTagline } from "@/components/editor/image/InspirationTagline";\nimport { ImageStudioWeeklyCarousel } from "@/components/editor/image/ImageStudioWeeklyCarousel";',
        1,
    )
    text, n = re.subn(
        r'(\{gallery\.length === 0 && !promptFocused && !prompt\.trim\(\) && \(\s*'
        r'<InspirationTagline active className="shrink-0" />\s*'
        r'\)\})',
        r'\1\n'
        r'              {gallery.length === 0 && !promptFocused && !output && (\n'
        r'                <div className="mt-3 shrink-0">\n'
        r'                  <ImageStudioWeeklyCarousel />\n'
        r'                </div>\n'
        r'              )}',
        text,
        count=1,
    )
    print("carousel", n)

text = text.replace(
    '<StudioBackLink className="shrink-0" />',
    '<StudioBackLink className="-ml-1.5 shrink-0" />',
)
text = text.replace(
    '<StudioBackLink className="-ml-1 shrink-0" />',
    '<StudioBackLink className="-ml-1.5 shrink-0" />',
)

if len(text) < 20000 or "export function ImageEditor" not in text or "PLACEHOLDER" in text:
    print("ABORT final"); sys.exit(1)

path.write_text(text)
print("DONE", len(orig), "->", len(text))
print("remaining Studio title spans", text.count('text-[#FF5A1F]">Studio</span>'))
print("Balance left", "Balance" in text)
