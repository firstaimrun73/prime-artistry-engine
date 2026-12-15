#!/usr/bin/env python3
"""Restore broken AI Studio state refs on main. Minimal, no redesign."""
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()
orig = t

# 1) Enter key: use generateBusy instead of undefined generating
t = t.replace(
    "if (!generating) void runGenerate();",
    "if (!generateBusy) void runGenerate();",
)

# 2) Generate button spinner: busy when video running or any image jobs
t = t.replace(
    "{generating ? (",
    "{(isVideo ? generatingVideo : activeImageJobs > 0) ? (",
)

# 3) Clean trailing-comma toast
t = t.replace(
    'toast.message("A video is already generating.",);',
    'toast.message("A video is already generating.");',
)

# 4) Upgrade CTA on low-credit reply path
old_reply = '''                  {m.status === "reply" && m.replyText && (
                    <div
                      className={cn(
                        "rounded-2xl border px-3 py-2.5 text-sm leading-relaxed",
                        isDark
                          ? "border-white/10 bg-black/30 text-white/90"
                          : "border-border bg-secondary/60 text-foreground",
                      )}
                    >
                      {m.replyText}
                    </div>
                  )}'''

new_reply = '''                  {m.status === "reply" && m.replyText && (
                    <div className="space-y-2">
                      <div
                        className={cn(
                          "rounded-2xl border px-3 py-2.5 text-sm leading-relaxed",
                          isDark
                            ? "border-white/10 bg-black/30 text-white/90"
                            : "border-border bg-secondary/60 text-foreground",
                        )}
                      >
                        {m.replyText}
                      </div>
                      {m.showUpgrade && (
                        <Link
                          to="/pricing"
                          className="inline-flex items-center justify-center rounded-full bg-[#FF6A1A] px-4 py-2 text-sm font-semibold text-white"
                        >
                          Upgrade plan
                        </Link>
                      )}
                    </div>
                  )}'''

if old_reply in t:
    t = t.replace(old_reply, new_reply)
    print("upgrade CTA added")
else:
    print("reply block pattern not exact — checking showUpgrade render")
    if "m.showUpgrade" not in t:
        raise SystemExit("failed to patch reply upgrade CTA")

# 5) Credits chip near mode switch — only if not already present
if "profile?.credits" not in t and "Credits left" not in t:
    # Insert after Header a small credit line is risky; add under muted helper near generate
    marker = '{!user && "Sign in required to generate."}'
    if marker in t:
        t = t.replace(
            marker,
            marker
            + '\n            {user && profile && (
              <span className="ml-1 font-medium">\n                · {profile.credits ?? 0} credits\n              </span>
            )}',
        )
        print("credits chip added")

# Safety: no leftover bare `generating` identifier usages (status string ok)
bad = []
for i, line in enumerate(t.splitlines(), 1):
    # allow status union and agent reply text
    if "generating" in line and "generatingVideo" not in line and "status" not in line and "generat" not in line.lower()[:20]:
        if "!generating" in line or "{generating" in line or "generating ?" in line:
            bad.append((i, line.strip()))
if bad:
    print("still broken:", bad)
    raise SystemExit(1)

if t == orig:
    raise SystemExit("no changes applied")

p.write_text(t)
print("ok", p, "delta", len(t) - len(orig))
