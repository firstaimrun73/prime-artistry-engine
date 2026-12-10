#!/usr/bin/env python3
"""Surgical Image Studio header polish — ChatGPT-style chrome."""
from pathlib import Path

p = Path("src/components/editor/image/ImageEditor.tsx")
text = p.read_text()

old_header = (
    "          {/* ——— HEADER ——— */}\n"
    '          <header className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-border/40 pb-2">\n'
    '            <div className="flex min-w-0 items-center gap-2">\n'
    '              <StudioBackLink className="shrink-0" />\n'
    '              <div className="min-w-0">\n'
    '                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">\n'
    "                  Motio2edit\n"
    "                </p>\n"
    '                <div className="flex flex-wrap items-center gap-1.5">\n'
    '                  <h1 className="text-base font-extrabold tracking-tight sm:text-lg">\n'
    '                    <span className="text-foreground">Image</span>{" "}\n'
    '                    <span className="text-[#FF5A1F]">Studio</span>\n'
    "                  </h1>"
)

new_header = (
    "          {/* ——— HEADER ——— ChatGPT-style: brand + tier · credits · avatar, no divider line */}\n"
    '          <header className="mb-3 flex shrink-0 items-center justify-between gap-2">\n'
    '            <div className="flex min-w-0 items-center gap-2.5">\n'
    '              <StudioBackLink className="shrink-0" />\n'
    '              <div className="min-w-0">\n'
    '                <div className="flex flex-wrap items-center gap-1.5">\n'
    '                  <h1 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">\n'
    "                    Image Studio\n"
    "                  </h1>"
)

old_balance = (
    "              {!isAdmin && (\n"
    '                <div className="flex flex-col items-end rounded-xl border border-border/50 bg-card/60 px-2.5 py-1 backdrop-blur-sm leading-tight">\n'
    '                  <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Balance</span>\n'
    '                  <span className="text-xs font-bold tabular-nums text-foreground sm:text-sm">\n'
    '                    {profile?.credits ?? 0} <span className="font-medium text-muted-foreground">credits</span>\n'
    "                  </span>\n"
    "                </div>\n"
    "              )}"
)

new_balance = (
    "              {!isAdmin && (\n"
    "                <button\n"
    '                  type="button"\n'
    '                  onClick={() => { window.location.href = "/dashboard"; }}\n'
    '                  className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-secondary/60 px-2.5 py-1 text-xs font-semibold text-foreground backdrop-blur-sm transition hover:border-primary/40"\n'
    "                  aria-label={`${profile?.credits ?? 0} credits`}\n"
    "                >\n"
    '                  <span className="tabular-nums">{profile?.credits ?? 0}</span>\n'
    '                  <span className="font-medium text-muted-foreground">credits</span>\n'
    "                </button>\n"
    "              )}"
)

old_result = (
    '          <div className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-border/40 pb-2">\n'
    '            <div className="flex min-w-0 items-center gap-2">\n'
    '              <StudioBackLink className="shrink-0" />\n'
    '              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Motio2edit</span>\n'
    '              <h1 className="truncate text-base font-extrabold tracking-tight">\n'
    '                <span className="text-foreground">Image</span>{" "}\n'
    '                <span className="text-[#FF5A1F]">Studio</span>\n'
    "              </h1>\n"
    "            </div>"
)

new_result = (
    '          <div className="mb-3 flex shrink-0 items-center justify-between gap-2">\n'
    '            <div className="flex min-w-0 items-center gap-2.5">\n'
    '              <StudioBackLink className="shrink-0" />\n'
    '              <h1 className="truncate text-base font-semibold tracking-tight text-foreground">\n'
    "                Image Studio\n"
    "              </h1>\n"
    "            </div>"
)

ok = 0
for name, o, n in [("header", old_header, new_header), ("balance", old_balance, new_balance), ("result", old_result, new_result)]:
    if o not in text:
        raise SystemExit(f"missing {name}")
    text = text.replace(o, n, 1)
    ok += 1

p.write_text(text)
print(f"patched {ok} blocks, Balance left={text.count('Balance')}")
