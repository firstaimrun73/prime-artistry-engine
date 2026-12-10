#!/usr/bin/env python3
"""Surgical Image Studio header polish — ChatGPT-style chrome."""
from pathlib import Path

p = Path("src/components/editor/image/ImageEditor.tsx")
text = p.read_text()

old_header = """          {/* ——— HEADER ——— */}
          <header className=\"mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-border/40 pb-2\">
            <div className=\"flex min-w-0 items-center gap-2\">
              <StudioBackLink className=\"shrink-0\" />
              <div className=\"min-w-0\">
                <p className=\"text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground\">
                  Motio2edit
                </p>
                <div className=\"flex flex-wrap items-center gap-1.5\">
                  <h1 className=\"text-base font-extrabold tracking-tight sm:text-lg\">
                    <span className=\"text-foreground\">Image</span>{\" \"}
                    <span className=\"text-[#FF5A1F]\">Studio</span>
                  </h1>"""

new_header = """          {/* ——— HEADER ——— ChatGPT-style: brand + tier · credits · avatar, no divider line */}
          <header className=\"mb-3 flex shrink-0 items-center justify-between gap-2\">
            <div className=\"flex min-w-0 items-center gap-2.5\">
              <StudioBackLink className=\"shrink-0\" />
              <div className=\"min-w-0\">
                <div className=\"flex flex-wrap items-center gap-1.5\">
                  <h1 className=\"text-base font-semibold tracking-tight text-foreground sm:text-lg\">
                    Image Studio
                  </h1>"""

old_balance = """              {!isAdmin && (
                <div className=\"flex flex-col items-end rounded-xl border border-border/50 bg-card/60 px-2.5 py-1 backdrop-blur-sm leading-tight\">
                  <span className=\"text-[9px] font-semibold uppercase tracking-wide text-muted-foreground\">Balance</span>
                  <span className=\"text-xs font-bold tabular-nums text-foreground sm:text-sm\">
                    {profile?.credits ?? 0} <span className=\"font-medium text-muted-foreground\">credits</span>
                  </span>
                </div>
              )}"""

new_balance = """              {!isAdmin && (
                <button
                  type=\"button\"
                  onClick={() => { window.location.href = \"/dashboard\"; }}
                  className=\"inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-secondary/60 px-2.5 py-1 text-xs font-semibold text-foreground backdrop-blur-sm transition hover:border-primary/40\"
                  aria-label={`${profile?.credits ?? 0} credits`}
                >
                  <span className=\"tabular-nums\">{profile?.credits ?? 0}</span>
                  <span className=\"font-medium text-muted-foreground\">credits</span>
                </button>
              )}"""

old_result = """          <div className=\"mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-border/40 pb-2\">
            <div className=\"flex min-w-0 items-center gap-2\">
              <StudioBackLink className=\"shrink-0\" />
              <span className=\"text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground\">Motio2edit</span>
              <h1 className=\"truncate text-base font-extrabold tracking-tight\">
                <span className=\"text-foreground\">Image</span>{\" \"}
                <span className=\"text-[#FF5A1F]\">Studio</span>
              </h1>
            </div>"""

new_result = """          <div className=\"mb-3 flex shrink-0 items-center justify-between gap-2\">
            <div className=\"flex min-w-0 items-center gap-2.5\">
              <StudioBackLink className=\"shrink-0\" />
              <h1 className=\"truncate text-base font-semibold tracking-tight text-foreground\">
                Image Studio
              </h1>
            </div>"""

ok = 0
for name, o, n in [("header", old_header, new_header), ("balance", old_balance, new_balance), ("result", old_result, new_result)]:
    if o not in text:
        raise SystemExit(f"missing {name}")
    text = text.replace(o, n, 1)
    ok += 1

p.write_text(text)
print(f"patched {ok} blocks, Balance left={text.count('Balance')}")
