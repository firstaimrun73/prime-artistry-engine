#!/usr/bin/env python3
"""Patch AiStudioWorkspace for concurrent image jobs, locked progress colors, R2 discover, upgrade CTA."""
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()

# 1) Import R2 discover samples
if "discover-r2-samples" not in t:
    t = t.replace(
        'import { useTheme } from "@/lib/theme";',
        'import { useTheme } from "@/lib/theme";\nimport { getDiscoverImageSamples } from "@/lib/discover-r2-samples";',
    )

# 2) Replace DISCOVER_ITEMS unsplash with R2 images (first 8)
old_discover_start = t.find("const DISCOVER_ITEMS = [")
if old_discover_start >= 0 and "getDiscoverImageSamples" not in t[old_discover_start:old_discover_start+80]:
    end = t.find("];", old_discover_start)
    end = t.find("\n", end) + 1
    replacement = '''const DISCOVER_ITEMS = getDiscoverImageSamples()
  .slice(0, 12)
  .map((s) => ({
    id: s.id,
    kind: "image" as const,
    url: s.url,
    info: s.title,
    prompt: s.prompt,
  }));
'''
    t = t[:old_discover_start] + replacement + t[end:]
    print("discover items -> R2")

# 3) StudioMessage: genKind + showUpgrade
if "genKind?:" not in t:
    t = t.replace(
        "  replyText?: string;\n};",
        "  replyText?: string;\n  genKind?: \"image\" | \"video\";\n  showUpgrade?: boolean;\n};",
    )
    print("message fields")

# 4) Concurrent jobs: activeImageJobs + generatingVideo instead of single generating lock
if "activeImageJobs" not in t:
    t = t.replace(
        "const [generating, setGenerating] = useState(false);",
        "const [activeImageJobs, setActiveImageJobs] = useState(0);\n  const [generatingVideo, setGeneratingVideo] = useState(false);",
    )
    # compute busy for video-only hard lock
    if "const MAX_PARALLEL_IMAGES" not in t:
        t = t.replace(
            "const isVideo = mode === \"video\";",
            "const isVideo = mode === \"video\";\n  const MAX_PARALLEL_IMAGES = 4;\n  const imageSlotsFull = activeImageJobs >= MAX_PARALLEL_IMAGES;\n  const generateBusy = isVideo ? generatingVideo : imageSlotsFull;",
        )
    print("concurrent state")

# Replace setGenerating(true/false) paths carefully in runGenerate
# Image path: increment/decrement activeImageJobs; video: generatingVideo

# setGenerating(true) after runId
if "setGenerating(true)" in t:
    t = t.replace(
        "const runId = ++runIdRef.current;\n    setGenerating(true);",
        "const runId = ++runIdRef.current;\n    if (isVideo) setGeneratingVideo(true);\n    else setActiveImageJobs((n) => n + 1);",
    )

# finally block
if "setGenerating(false)" in t:
    t = t.replace(
        "endGeneration();\n      setGenerating(false);",
        "endGeneration();\n      if (isVideo) setGeneratingVideo(false);\n      else setActiveImageJobs((n) => Math.max(0, n - 1));",
    )

# disabled={generating} -> generateBusy
t = t.replace("disabled={generating}", "disabled={generateBusy}")

# 5) On AI messages during generate, set genKind
# preparing message
if 'statusText: isVideo ? "Understanding your request' in t and "genKind:" not in t[t.find("const aiMsg: StudioMessage"):t.find("const aiMsg: StudioMessage")+400]:
    t = t.replace(
        '''const aiMsg: StudioMessage = {
      id: aiId,
      role: "ai",
      status: "preparing",
      statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
    };''',
        '''const aiMsg: StudioMessage = {
      id: aiId,
      role: "ai",
      status: "preparing",
      statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
      genKind: isVideo ? "video" : "image",
    };''',
    )
    print("genKind on aiMsg")

# video upgrade path message
t = t.replace(
    '{ id: aiId, role: "ai", status: "preparing", statusText: "Starting video request…" }',
    '{ id: aiId, role: "ai", status: "preparing", statusText: "Starting video request…", genKind: "video" as const }',
)

# low credit: showUpgrade
t = t.replace(
    "replyText: `Please upgrade, ${who} — then keep having fun with your creativity. Credits are checked on the server before each generation.`,",
    "replyText: `Please upgrade, ${who} — then keep having fun with your creativity. Credits are checked on the server before each generation.`,\n          showUpgrade: true,",
)

# 6) PixelBlockProgress: use m.genKind, pass status
t = t.replace(
    '''                        <PixelBlockProgress
                          mode={isVideo ? "video" : "image"}
                          statusText={m.statusText || "Working…"}
                        />''',
    '''                        <PixelBlockProgress
                          mode={m.genKind === "video" ? "video" : "image"}
                          statusText={m.statusText || "Working…"}
                          status={m.status}
                        />''',
)

# 7) Upgrade button under reply when showUpgrade
if "showUpgrade" in t and "Upgrade plan" not in t:
    t = t.replace(
        '''                  {m.status === "reply" && m.replyText && (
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
                  )}''',
        '''                  {m.status === "reply" && m.replyText && (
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
                  )}''',
    )
    print("upgrade button")

# Guard: before starting image job if slots full
if "imageSlotsFull" in t and "Too many image jobs" not in t:
    t = t.replace(
        "if (!text) {\n      toast.error(\"Enter a short prompt describing what you want.\");\n      return;\n    }",
        "if (!text) {\n      toast.error(\"Enter a short prompt describing what you want.\");\n      return;\n    }\n    if (!isVideo && imageSlotsFull) {\n      toast.message(\"Up to 4 image generations at once — wait for one to finish.\");\n      return;\n    }\n    if (isVideo && generatingVideo) {\n      toast.message(\"A video is already generating.\",);\n      return;\n    }",
    )

p.write_text(t)
print("patched", p, "len", len(t))
