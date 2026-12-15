#!/usr/bin/env python3
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()

# Soft credit helper text — no fixed ~10 display
for old in [
    '{isVideo ? "Video uses more credits." : `Image ~${imageCost} credits.`} Signed-in\n            required to generate.\n            {refs.length > 1 && " · Multiple references (primary + extras)"}',
    '{isVideo ? "Video uses more credits." : `Image ~${imageCost} credits.`} Signed-in required to generate.',
]:
    if old in t:
        t = t.replace(
            old,
            '{isVideo\n              ? "Video generation uses credits from your plan."\n              : "Credits are charged on the server when generation starts."}{" "}\n            {!user && "Sign in required to generate."}\n            {refs.length > 0 && ` · References ${refs.length}/6`}',
        )
        print("credit helper updated")
        break
else:
    print("credit helper pattern not found")

# Max refs label when at capacity
if "Max 6 references" not in t:
    # after setRefs slice(0, 6)
    if "setRefs((prev) => [...prev, ...next].slice(0, 6));" in t:
        t = t.replace(
            "setRefs((prev) => [...prev, ...next].slice(0, 6));",
            '''setRefs((prev) => {
      const merged = [...prev, ...next].slice(0, 6);
      if (prev.length + next.length > 6) {
        toast.message("Max 6 reference images.");
      }
      return merged;
    });''',
        )
        print("max refs toast")

# Anti-spam: rate limit sends + trim chat
if "lastSendAtRef" not in t:
    t = t.replace(
        "const runIdRef = useRef(0);",
        '''const runIdRef = useRef(0);
  const lastSendAtRef = useRef(0);
  const MAX_CHAT_MESSAGES = 40;''',
    )
    # trim messages helper after setMessages in agent reply paths — inject at start of runGenerate after text check
    needle = "const runGenerate = async () => {\n    const text = prompt.trim();"
    insert = '''const runGenerate = async () => {
    const text = prompt.trim();
    const now = Date.now();
    if (now - lastSendAtRef.current < 1200) {
      toast.message("Slow down a little…");
      return;
    }
    lastSendAtRef.current = now;'''
    if needle in t:
        t = t.replace(needle, insert)
        print("spam guard")

    # auto-trim messages whenever we append
    t = t.replace(
        "setMessages((prev) => [...prev, userMsg, aiMsg]);",
        "setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));",
    )
    t = t.replace(
        "setMessages((prev) => [\n        ...prev,\n        userMsg,\n        { id: aiId, role: \"ai\", status: \"preparing\", statusText: \"Starting video request…\" },\n      ]);",
        "setMessages((prev) => [...prev, userMsg, { id: aiId, role: \"ai\", status: \"preparing\", statusText: \"Starting video request…\" }].slice(-MAX_CHAT_MESSAGES));",
    )
    t = t.replace(
        "setMessages((prev) => [...prev, userMsg, aiMsg]);\n    setPrompt(\"\");\n    setPromptFocused(false);\n    startGeneration",
        "setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));\n    setPrompt(\"\");\n    setPromptFocused(false);\n    startGeneration",
    )
    print("chat trim")

# Low credit message without hardcoding cost if present
if "You need about ${cost} credits" in t:
    t = t.replace(
        "`Please upgrade, ${who} — then keep having fun with your creativity. You need about ${cost} credits for this image.`",
        "`Please upgrade, ${who} — then keep having fun with your creativity. Credits are checked on the server before each generation.`",
    )
    print("low credit soft")

p.write_text(t)
print("wrote", p, "len", len(t))
