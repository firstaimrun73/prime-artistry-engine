#!/usr/bin/env python3
"""Patch AiStudioWorkspace for Discover-on-type, SD label, festivals, chat reply, no scrollbars."""
from pathlib import Path

p = Path("src/components/studio/AiStudioWorkspace.tsx")
t = p.read_text()

# 1) Quality option Standard -> SD
t = t.replace(
    '<option value="sd">Standard</option>',
    '<option value="sd">SD</option>',
)

# 2) showDiscover: hide whenever composing (focus or text)
old_show = "const showDiscover = !promptFocused && prompt.trim().length === 0 && messages.length === 0;"
new_show = "const composing = promptFocused || prompt.trim().length > 0;\n  const showDiscover = !composing && messages.length === 0;"
if old_show in t:
    t = t.replace(old_show, new_show)

# 3) Expand agent replies for festivals + talk
old_agent = '''const AGENT_REPLIES: { match: RegExp; reply: string }[] = [
  {
    match: /^(hi|hello|hey|hii+|helo|hola)\\b/i,
    reply:
      "Hey! I'm your Motio2edit AI Studio assistant. Describe an image or video, or upload a photo to edit — I'll generate it for you.",
  },
  {
    match: /^(thanks|thank you|thx|ty)\\b/i,
    reply: "You're welcome! Ready when you are — drop a prompt or upload a reference.",
  },
  {
    match: /^(help|what can you do|how)\\b/i,
    reply:
      "Upload a photo (or several as references), type what you want, pick Standard/Premium, then hit Generate. You can also switch to Video mode. Use Composer for aspect ratio and quality controls.",
  },
  {
    match: /^(ok|okay|cool|nice|great)\\b/i,
    reply: "Great — tell me what you'd like to create or edit next.",
  },
];'''

new_agent = '''const AGENT_REPLIES: { match: RegExp; reply: string }[] = [
  {
    match: /merry\\s*christmas|happy\\s*christmas|xmas/i,
    reply: "Merry Christmas! 🎄✨ Hope your day is warm and bright. Want a festive image or video? Describe it and I'll help create it.",
  },
  {
    match: /happy\\s*new\\s*year|new\\s*year\\s*2027|new\\s*year/i,
    reply: "Happy New Year 2027! 🎉✨ Wishing you creative wins ahead. Tell me an image or video idea and we'll make it.",
  },
  {
    match: /happy\\s*diwali|diwali|deepavali/i,
    reply: "Happy Diwali! 🪔✨ Describe a festive scene and I'll generate it for you.",
  },
  {
    match: /happy\\s*holi/i,
    reply: "Happy Holi! 🎨🌈 Describe the vibe and I'll create the image or video.",
  },
  {
    match: /eid\\s*mubarak|happy\\s*eid/i,
    reply: "Eid Mubarak! 🌙✨ Want a special card or scene? Describe it and generate.",
  },
  {
    match: /can you talk|do you talk|voice chat|speak with me|let'?s talk|talk to me|chat with me|are you a chatbot/i,
    reply: "I can't have a full conversation here — this Studio is for generating photos and videos. For chat-style features you'd need a higher plan later; for now, describe an image or video and hit Generate.",
  },
  {
    match: /^(hi|hello|hey|hii+|helo|hola)\\b/i,
    reply:
      "Hey! I'm your Motio2edit AI Studio assistant. Describe an image or video, or upload a photo to edit — I'll generate it for you.",
  },
  {
    match: /^(thanks|thank you|thx|ty)\\b/i,
    reply: "You're welcome! Ready when you are — drop a prompt or upload a reference.",
  },
  {
    match: /^(help|what can you do|how)\\b/i,
    reply:
      "Upload a photo (or several as references), type what you want, pick Standard/Premium, then hit Generate. You can also switch to Video mode. Use Composer for aspect ratio and quality controls.",
  },
  {
    match: /^(ok|okay|cool|nice|great)\\b/i,
    reply: "Great — tell me what you'd like to create or edit next.",
  },
];'''

if old_agent in t:
    t = t.replace(old_agent, new_agent)
else:
    print("WARN: AGENT_REPLIES block not exact-matched")

# 4) tryAgentReply allow longer festival strings
t = t.replace(
    "if (t.length > 48) return null;",
    "if (t.length > 120) return null;",
    1,
)

# 5) Quiet image not-enough-credits (no red toast)
old_cred = '''    if (!isVideo) {
      const cost = imageCost;
      if (!isAdmin && (profile.credits ?? 0) < cost) {
        toast.error(`Not enough credits (~${cost}). Upgrade for more.`);
        return;
      }
    }'''

new_cred = '''    if (!isVideo) {
      const cost = imageCost;
      if (!isAdmin && (profile.credits ?? 0) < cost) {
        const userMsg: StudioMessage = {
          id: uid(),
          role: "user",
          prompt: text,
          mediaPreview: refs[0]?.preview ?? null,
          mediaKind: refs[0]?.kind ?? null,
        };
        const aiMsg: StudioMessage = {
          id: uid(),
          role: "ai",
          status: "reply",
          replyText: `You need about ${cost} credits for this image. Top up or upgrade when you're ready — then try again.`,
        };
        setMessages((prev) => [...prev, userMsg, aiMsg]);
        setPrompt("");
        return;
      }
    }'''

if old_cred in t:
    t = t.replace(old_cred, new_cred)

# 6) Video locked: progress then upgrade message
old_vid = '''    if (isVideo && !videoOk && !isAdmin) {
      toast.error("Video generation requires a paid plan.");
      return;
    }'''

new_vid = '''    if (isVideo && !videoOk && !isAdmin) {
      const userMsg: StudioMessage = {
        id: uid(),
        role: "user",
        prompt: text,
        mediaPreview: refs[0]?.preview ?? null,
        mediaKind: refs[0]?.kind ?? null,
      };
      const aiId = uid();
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: aiId, role: "ai", status: "preparing", statusText: "Starting video request…" },
      ]);
      setPrompt("");
      setTimeout(() => {
        updateAiMessage(aiId, {
          status: "error",
          statusText: "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
          error: "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
        });
      }, 900);
      return;
    }'''

if old_vid in t:
    t = t.replace(old_vid, new_vid)

# 7) Hide scrollbars on overflow rows
t = t.replace(
    'className="flex gap-2 overflow-x-auto pb-1"',
    'className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"',
)

# 8) Empty state quote instead of plain mid text
old_empty = '''          {messages.length === 0 && (
            <div className={cn("rounded-2xl border p-4 text-sm", card, muted)}>
              Write a prompt, optionally upload a photo or clip, then generate.
            </div>
          )}'''

new_empty = '''          {messages.length === 0 && (
            <div className={cn("rounded-2xl border p-4 text-sm space-y-2", card)}>
              <p className={cn("leading-relaxed", muted)}>
                {["Every great image starts with one clear idea.","Create something only you would think of.","Small prompts can make bold pictures.","Your next favorite frame is one sentence away.","Describe the feeling — the pixels will follow.","Art is just intention, sharpened.","Quiet ideas often make the loudest images.","Start simple. Let the details arrive."][Math.floor(Date.now()/60000)%8]}
              </p>
              <p className={cn("text-xs", muted)}>
                Write a prompt, optionally upload a photo or clip, then generate.
              </p>
            </div>
          )}'''

if old_empty in t:
    t = t.replace(old_empty, new_empty)
else:
    print("WARN: empty state not exact-matched")

# 9) Move Discover section comment — keep under sticky by ensuring showDiscover gates
# Already gated. Also clear focus delay via prompt clear after agent reply
t = t.replace(
    "setMessages((prev) => [...prev, userMsg, aiMsg]);\n      setPrompt(\"\");\n      return;\n    }\n\n    if (!profile)",
    "setMessages((prev) => [...prev, userMsg, aiMsg]);\n      setPrompt(\"\");\n      setPromptFocused(false);\n      return;\n    }\n\n    if (!profile)",
    1,
)

p.write_text(t)
print("patched", p)
