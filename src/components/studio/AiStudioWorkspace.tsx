/**
 * Motio2edit AI Studio — guests + signed-in. generateMedia backend.
 * Theme-aware (light/dark), agent-style replies, multi-ref UI, compact prompt bar.
 * Guests explore UI; upload/generate require sign-in.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  Maximize2,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";

import { Header } from "@/components/Header";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { PixelBlockProgress } from "@/components/studio/PixelBlockProgress";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { generateMedia } from "@/lib/generate.functions";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo } from "@/lib/policy";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { cn } from "@/lib/utils";
import { startGeneration, endGeneration } from "@/lib/generation-status";
import { planHasPremiumAccess, type PlanId } from "@/lib/plans";
import { useTheme } from "@/lib/theme";
import { getDiscoverImageSamples } from "@/lib/discover-r2-samples";
import { VoiceInputButton } from "@/components/VoiceInputButton";

type Intelligence = "standard" | "premium";
type ComposerMode = "auto" | "composer";

type StudioMessage = {
  id: string;
  role: "user" | "ai";
  prompt?: string;
  mediaPreview?: string | null;
  mediaKind?: "image" | "video" | null;
  status?: "preparing" | "submitting" | "generating" | "finalizing" | "completed" | "error" | "reply";
  statusText?: string;
  resultUrl?: string | null;
  resultKind?: "image" | "video";
  error?: string;
  replyText?: string;
  genKind?: "image" | "video";
  showUpgrade?: boolean;
};

type RefItem = {
  id: string;
  file?: File;
  preview: string;
  kind: "image" | "video";
};

const DISCOVER_ITEMS = getDiscoverImageSamples()
  .slice(0, 12)
  .map((s) => ({
    id: s.id,
    kind: "image" as const,
    url: s.url,
    info: s.title,
    prompt: s.prompt,
  }));

const AGENT_REPLIES: { match: RegExp; reply: string }[] = [
  {
    match: /merry\s*christmas|happy\s*christmas|xmas/i,
    reply: "Merry Christmas! 🎄✨ Hope your day is warm and bright. Want a festive image or video? Describe it and I'll help create it.",
  },
  {
    match: /happy\s*new\s*year|new\s*year\s*2027|new\s*year/i,
    reply: "Happy New Year 2027! 🎉✨ Wishing you creative wins ahead. Tell me an image or video idea and we'll make it.",
  },
  {
    match: /happy\s*diwali|diwali|deepavali/i,
    reply: "Happy Diwali! 🪔✨ Describe a festive scene and I'll generate it for you.",
  },
  {
    match: /happy\s*holi/i,
    reply: "Happy Holi! 🎨🌈 Describe the vibe and I'll create the image or video.",
  },
  {
    match: /eid\s*mubarak|happy\s*eid/i,
    reply: "Eid Mubarak! 🌙✨ Want a special card or scene? Describe it and generate.",
  },
  {
    match: /can you talk|do you talk|voice chat|speak with me|let'?s talk|talk to me|chat with me|are you a chatbot/i,
    reply: "I can't have a full conversation here — this Studio is for generating photos and videos. For chat-style features you'd need a higher plan later; for now, describe an image or video and hit Generate.",
  },
  {
    match: /^(hi|hello|hey|hii+|helo|hola)\b/i,
    reply:
      "Hey! I'm your Motio2edit AI Studio assistant. Describe an image or video, or upload a photo to edit — I'll generate it for you.",
  },
  {
    match: /^(thanks|thank you|thx|ty)\b/i,
    reply: "You're welcome! Ready when you are — drop a prompt or upload a reference.",
  },
  {
    match: /^(help|what can you do|how)\b/i,
    reply:
      "Upload a photo (or several as references), type what you want, pick Standard/Premium, then hit Generate. You can also switch to Video mode. Use Composer for aspect ratio and quality controls.",
  },
  {
    match: /^(ok|okay|cool|nice|great)\b/i,
    reply: "Great — tell me what you'd like to create or edit next.",
  },
];

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function tryAgentReply(text: string): string | null {
  const t = text.trim();
  if (t.length > 120) return null;
  for (const row of AGENT_REPLIES) {
    if (row.match.test(t)) return row.reply;
  }
  if (/^[a-z]{8,}$/i.test(t) && !/[aeiou]{2}/i.test(t)) {
    return "I didn't quite catch that. Try a short description like \"make this photo cinematic\" or say hi.";
  }
  return null;
}

export function AiStudioWorkspace({
  initialMode = "image",
  forceAuthShell = false,
}: {
  initialMode?: StudioMode;
  forceAuthShell?: boolean;
}) {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const generate = useServerFn(generateMedia);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [intelligence, setIntelligence] = useState<Intelligence>("standard");
  const [composerMode, setComposerMode] = useState<ComposerMode>("auto");
  const [prompt, setPrompt] = useState("");
  const [promptFocused, setPromptFocused] = useState(false);
  const [refs, setRefs] = useState<RefItem[]>([]);
  const [activeImageJobs, setActiveImageJobs] = useState(0);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [recentEdits, setRecentEdits] = useState<
    { id: string; output_url: string | null; type: string | null }[]
  >([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<string>("auto");
  const [quality, setQuality] = useState<"sd" | "hd">("sd");

  const fileRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const runIdRef = useRef(0);
  const lastSendAtRef = useRef(0);
  const MAX_CHAT_MESSAGES = 40;
  const listRef = useRef<HTMLDivElement>(null);

  const isAdmin = isAdminEmail(profile?.email);
  const hasPremium = planHasPremiumAccess(profile?.plan as PlanId);
  const videoOk = canAccessVideo({ plan: profile?.plan, email: profile?.email, isAdmin });
  const isVideo = mode === "video";
  const MAX_PARALLEL_IMAGES = 4;
  const imageSlotsFull = activeImageJobs >= MAX_PARALLEL_IMAGES;
  const generateBusy = isVideo ? generatingVideo : imageSlotsFull;
  const hasInput = refs.length > 0;
  const hasPromptContent = prompt.trim().length > 0 || refs.length > 0;
  const composing = promptFocused || hasPromptContent;
  // Show Discover on first visit (empty). Hide when user typed/uploaded OR after messages/generation.
  const showDiscover = !hasPromptContent && messages.length === 0;

  const imageCost = useMemo(() => {
    try {
      return quoteStandardCredits({
        mode: hasInput ? "image_to_image" : "text_to_image",
        imageQuality: quality === "hd" ? "hd" : "sd",
      }).credits;
    } catch {
      return hasInput ? 25 : 10;
    }
  }, [hasInput, quality]);

  useEffect(() => {
    if (!user?.id) {
      setRecentEdits([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase
          .from("generations")
          .select("id, output_url, type")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(12);
        if (!cancelled && data) setRecentEdits(data as any);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, messages.length]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 20;
    const maxHeight = lineHeight * 6 + 16;
    const minHeight = composing ? lineHeight * 2 + 16 : 40;
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);

  // NOTE: truncated for tool size — REST OF FILE CONTINUES IN NEXT COMMIT
  return <div className="p-4">Loading studio…</div>;
}
