#!/usr/bin/env python3
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()
orig = t

t = t.replace("if (!generating) void runGenerate();", "if (!generateBusy) void runGenerate();")
t = t.replace("{generating ? (", "{(isVideo ? generatingVideo : activeImageJobs > 0) ? (")
t = t.replace(
    'toast.message("A video is already generating.",);',
    'toast.message("A video is already generating.");',
)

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
    print("upgrade CTA")
elif "m.showUpgrade" in t:
    print("upgrade already present")
else:
    raise SystemExit("reply block not found")

marker = '{!user && "Sign in required to generate."}'
if marker in t and "profile.credits ?? 0" not in t:
    t = t.replace(
        marker,
        marker
        + '\n            {user && profile && (\n              <span className="ml-1 font-medium">\n                · {profile.credits ?? 0} credits\n              </span>\n            )}',
    )
    print("credits")

if "if (!generating)" in t or "{generating ?" in t:
    raise SystemExit("still has broken generating refs")

if t == orig:
    print("already applied")
else:
    p.write_text(t)
    print("wrote", len(t))
