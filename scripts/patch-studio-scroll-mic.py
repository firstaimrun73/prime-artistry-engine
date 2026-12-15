#!/usr/bin/env python3
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()

if "aria-label=\"Voice input\"" in t and "h-[100dvh]" in t and "Please upgrade" in t:
    print("already patched")
    raise SystemExit(0)

t = t.replace(
    """  Maximize2,
  Settings2,
} from \"lucide-react\";""",
    """  Maximize2,
  Settings2,
  Mic,
  Languages,
} from \"lucide-react\";""",
)

old = '''        const aiMsg: StudioMessage = {
          id: uid(),
          role: "ai",
          status: "reply",
          replyText: `You need about ${cost} credits for this image. Top up or upgrade when you're ready — then try again.`,
        };'''
new = '''        const who =
          (profile.display_name || profile.email || "creator").split("@")[0];
        const aiMsg: StudioMessage = {
          id: uid(),
          role: "ai",
          status: "reply",
          replyText: `Please upgrade, ${who} — then keep having fun with your creativity. You need about ${cost} credits for this image.`,
        };'''
if old in t:
    t = t.replace(old, new)

t = t.replace(
    '<span className="hidden sm:inline">Generate</span>',
    '<span>Generate</span>',
)

t = t.replace(
    '<div className={cn("flex min-h-[100dvh] flex-col", shellBg)}>',
    '<div className={cn("flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden", shellBg)}>',
)
t = t.replace(
    '<main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-32 sm:px-4">',
    '<main className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col gap-2 px-3 pt-3 sm:px-4">',
)
t = t.replace(
    'className="flex min-h-[160px] flex-1 flex-col gap-3 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"',
    'className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"',
)
t = t.replace(
    'className={cn("sticky bottom-0 z-20 -mx-3 border-t px-3 py-3 backdrop-blur sm:-mx-4 sm:px-4", stickyBg)}',
    'className={cn("z-20 shrink-0 -mx-3 border-t px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-4 sm:px-4", stickyBg)}',
)

mic_block = '''
            <button
              type="button"
              onClick={() => {
                try {
                  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                  if (!SR) {
                    toast.error("Voice input is not supported on this browser.");
                    return;
                  }
                  const rec = new SR();
                  rec.lang = document.documentElement.lang || "en-US";
                  rec.interimResults = false;
                  rec.onresult = (ev: any) => {
                    const said = ev.results?.[0]?.[0]?.transcript || "";
                    if (said) setPrompt((p) => (p ? p + " " + said : said));
                  };
                  rec.onerror = () => toast.error("Could not capture voice.");
                  rec.start();
                  toast.message("Listening…");
                } catch {
                  toast.error("Voice input unavailable.");
                }
              }}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition",
                uploadBtn,
              )}
              aria-label="Voice input"
            >
              <Mic className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = prompt.trim();
                if (!next) {
                  toast.message("Type something first, then tap translate.");
                  return;
                }
                const q = encodeURIComponent(next);
                window.open(`https://translate.google.com/?sl=auto&tl=en&text=${q}&op=translate`, "_blank", "noopener,noreferrer");
              }}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition",
                uploadBtn,
              )}
              aria-label="Translate prompt"
            >
              <Languages className="h-4 w-4" />
            </button>
'''

marker = '''            <button
              type="button"
              disabled={generating}
              onClick={() => void runGenerate()}'''
if marker in t and 'aria-label="Voice input"' not in t:
    t = t.replace(marker, mic_block + marker)

t = t.replace(
    'rows={promptFocused || prompt.length > 40 ? 3 : 1}',
    'rows={promptFocused && prompt.length > 48 ? 2 : 1}',
)

p.write_text(t)
print("patched", p)
