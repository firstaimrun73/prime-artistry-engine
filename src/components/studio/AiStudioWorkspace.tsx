     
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
  Mic,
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
  const activeImageJobsRef = useRef(0);
  const generatingVideoRef = useRef(false);
  const activeGenerationCountRef = useRef(0);
  const generationStatusStartedRef = useRef(false);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [recentEdits, setRecentEdits] = useState<
    { id: string; output_url: string | null; type: string | null }[]
  >([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<string>("auto");
  const [quality, setQuality] = useState<"sd" | "hd">("sd");

  const fileRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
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
  const generationInProgress = isVideo ? generatingVideo : activeImageJobs > 0;
  const hasInput = refs.length > 0;
  const composing = promptFocused || prompt.trim().length > 0;
  const showDiscover = !composing && messages.length === 0;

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

  // Resize the prompt smoothly: two rows when active, up to six rows maximum.
  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;

    el.style.height = "auto";

    const lineHeight = 20;
    const maxHeight = lineHeight * 6 + 16;
    const minHeight = composing ? lineHeight * 2 + 16 : 40;
    const nextHeight = Math.min(
      Math.max(el.scrollHeight, minHeight),
      maxHeight,
    );

    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [prompt, composing]);

  const clearRefs = () => {
    refs.forEach((r) => {
      if (r.preview.startsWith("blob:")) URL.revokeObjectURL(r.preview);
    });
    setRefs([]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onPickFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    if (!user) {
      toast.error("Sign in to upload media.");
      navigate({ to: "/auth", search: { mode: "signin", redirect: "/studio" } });
      return;
    }
    const list = Array.from(files);
    const next: RefItem[] = [];
    for (const file of list) {
      const isVid = file.type.startsWith("video/");
      const isImg = file.type.startsWith("image/");
      if (!isVid && !isImg) continue;
      next.push({
        id: uid(),
        file,
        preview: URL.createObjectURL(file),
        kind: isVid ? "video" : "image",
      });
      if (isVid) setMode("video");
    }
    if (next.length === 0) {
      toast.error("Please choose image or video files.");
      return;
    }
    setRefs((prev) => {
      const merged = [...prev, ...next].slice(0, 6);
      if (prev.length + next.length > 6) {
        toast.message("Max 6 reference images.");
      }
      return merged;
    });
  };

  const removeRef = (id: string) => {
    setRefs((prev) => {
      const item = prev.find((r) => r.id === id);
      if (item?.preview.startsWith("blob:")) URL.revokeObjectURL(item.preview);
      return prev.filter((r) => r.id !== id);
    });
  };

  const updateAiMessage = useCallback((id: string, patch: Partial<StudioMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const runGenerate = async () => {
    const text = prompt.trim();
    const now = Date.now();
    if (now - lastSendAtRef.current < 1200) {
      toast.message("Slow down a little…");
      return;
    }
    lastSendAtRef.current = now;
    if (!user) {
      toast.error("Sign in to generate.");
      navigate({ to: "/auth", search: { mode: "signin", redirect: "/studio" } });
      return;
    }
    if (!text) {
      toast.error("Enter a short prompt describing what you want.");
      return;
    }
    if (!isVideo && activeImageJobsRef.current >= MAX_PARALLEL_IMAGES) {
      toast.message("Up to 4 image generations at once — wait for one to finish.");
      return;
    }
    if (isVideo && generatingVideoRef.current) {
      toast.message("A video is already generating.",);
      return;
    }

    const agent = tryAgentReply(text);
    if (agent) {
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
        replyText: agent,
      };
      setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
      setPrompt("");
      setPromptFocused(false);
      return;
    }

    if (!profile) {
      toast.error("Still loading your account… try again in a moment.");
      return;
    }
    if (intelligence === "premium" && !hasPremium) {
      toast.error("Premium is locked on your plan. Upgrade to Premium Studio.");
      return;
    }
    if (isVideo && !videoOk && !isAdmin) {
      const userMsg: StudioMessage = {
        id: uid(),
        role: "user",
        prompt: text,
        mediaPreview: refs[0]?.preview ?? null,
        mediaKind: refs[0]?.kind ?? null,
      };
      const aiId = uid();
      const aiMsg: StudioMessage = {
        id: aiId,
        role: "ai",
        status: "preparing",
        statusText: "Starting video request…",
        genKind: "video",
      };
      setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
      setPrompt("");
      setPromptFocused(false);
      setTimeout(() => {
        updateAiMessage(aiId, {
          status: "error",
          statusText: "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
          error: "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
        });
      }, 900);
      return;
    }
    if (!isVideo) {
      const cost = imageCost;
      if (!isAdmin && (profile.credits ?? 0) < cost) {
        const userMsg: StudioMessage = {
          id: uid(),
          role: "user",
          prompt: text,
          mediaPreview: refs[0]?.preview ?? null,
          mediaKind: refs[0]?.kind ?? null,
        };
        const who =
          (profile.display_name || profile.email || "creator").split("@")[0];
        const aiMsg: StudioMessage = {
          id: uid(),
          role: "ai",
          status: "reply",
          replyText: `Please upgrade, ${who} — then keep having fun with your creativity. Credits are checked on the server before each generation.`,
          showUpgrade: true,
        };
        setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
        setPrompt("");
        setPromptFocused(false);
        return;
      }
    }

    const primary = refs[0] ?? null;
    const userMsg: StudioMessage = {
      id: uid(),
      role: "user",
      prompt: text,
      mediaPreview: primary?.preview ?? null,
      mediaKind: primary?.kind ?? null,
    };
    const aiId = uid();
    const aiMsg: StudioMessage = {
      id: aiId,
      role: "ai",
      status: "preparing",
      statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
      genKind: isVideo ? "video" : "image",
    };

    const shouldStartGenerationStatus = activeGenerationCountRef.current === 0;
    activeGenerationCountRef.current += 1;
    if (isVideo) {
      generatingVideoRef.current = true;
      setGeneratingVideo(true);
    } else {
      activeImageJobsRef.current += 1;
      setActiveImageJobs(activeImageJobsRef.current);
    }

    try {
      if (shouldStartGenerationStatus) {
        startGeneration(isVideo ? "video" : "image", "/studio");
        generationStatusStartedRef.current = true;
      }
      setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
      setPrompt("");
      setPromptFocused(false);
      updateAiMessage(aiId, {
        status: "submitting",
        statusText: "Preparing your creative edit…",
      });

      let mediaUrl: string | undefined;
      if (primary?.file) {
        mediaUrl = await uploadToStorageUtil(primary.file, profile.id);
        if (!mediaUrl?.startsWith("https://")) {
          throw new Error("Upload failed. Please re-upload and try again.");
        }
      } else if (primary?.preview?.startsWith("https://")) {
        mediaUrl = primary.preview;
      }

      const extraUrls: string[] = [];
      for (const r of refs.slice(1)) {
        if (r.file) {
          try {
            const u = await uploadToStorageUtil(r.file, profile.id);
            if (u?.startsWith("https://")) extraUrls.push(u);
          } catch {
            /* skip */
          }
        }
      }

      updateAiMessage(aiId, {
        status: "generating",
        statusText: isVideo ? "Generating your video…" : "Generating your result…",
      });

      const studioTier =
        intelligence === "premium" ? ("pro" as const) : ("standard" as const);

      let videoMode: "text" | "image" | "video" = "text";
      if (isVideo) {
        if (primary?.kind === "video") videoMode = "video";
        else if (primary?.kind === "image" || mediaUrl) videoMode = "image";
        else videoMode = "text";
      }

      const res = await generate({
        data: isVideo
          ? {
              type: "video" as const,
              prompt: text,
              videoMode,
              imageUrl: mediaUrl,
              videoDuration: 5,
              studioTier,
              referenceImageUrls: extraUrls.length ? extraUrls : undefined,
              videoAspect: composerMode === "composer" ? aspect : undefined,
              workspaceMode: composerMode,
            }
          : {
              type: "image" as const,
              prompt: text,
              imageUrl: mediaUrl,
              studioTier,
              referenceImageUrls: extraUrls.length ? extraUrls : undefined,
              aspectRatio: composerMode === "composer" ? aspect : undefined,
              imageQuality: quality,
              workspaceMode: composerMode,
            },
      });

      const ok = res && typeof res === "object" && (res as any).ok !== false;
      const url =
        (res as any)?.url ||
        (res as any)?.resultUrl ||
        (res as any)?.outputUrl ||
        (res as any)?.data?.url;

      if (!ok || !url) {
        const errMsg =
          (res as any)?.error ||
          (res as any)?.message ||
          "Generation failed. Please try again.";
        updateAiMessage(aiId, {
          status: "error",
          statusText: errMsg,
          error: errMsg,
        });
        toast.error(errMsg);
        return;
      }

      updateAiMessage(aiId, {
        status: "completed",
        statusText: "Done",
        resultUrl: url,
        resultKind: isVideo ? "video" : "image",
      });
      toast.success(isVideo ? "Video ready" : "Image ready");
      void refreshProfile();
      clearRefs();
    } catch (e: any) {
      const errMsg = e?.message || "Something went wrong.";
      updateAiMessage(aiId, { status: "error", statusText: errMsg, error: errMsg });
      toast.error(errMsg);
    } finally {
      if (isVideo) {
        generatingVideoRef.current = false;
        setGeneratingVideo(false);
      } else {
        activeImageJobsRef.current = Math.max(0, activeImageJobsRef.current - 1);
        setActiveImageJobs(activeImageJobsRef.current);
      }
      activeGenerationCountRef.current = Math.max(0, activeGenerationCountRef.current - 1);
      if (activeGenerationCountRef.current === 0 && generationStatusStartedRef.current) {
        generationStatusStartedRef.current = false;
        endGeneration();
      }
    }
  };

  void forceAuthShell;

  const shellBg = isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground";
  const muted = isDark ? "text-white/50" : "text-muted-foreground";
  const card = isDark
    ? "border-white/10 bg-white/[0.03]"
    : "border-border bg-secondary/40";
  const chipActive = isDark ? "bg-white/15 text-white" : "bg-secondary text-foreground";
  const chipIdle = isDark ? "bg-transparent text-white/45" : "bg-transparent text-muted-foreground";
  const stickyBg = isDark
    ? "border-white/10 bg-[#0E0C0A]/95"
    : "border-border bg-background/95";
  const inputCls = isDark
    ? "border-white/12 bg-white/[0.06] text-white placeholder:text-white/35 focus:border-[#FF6A1A]/50"
    : "border-border bg-secondary/50 text-foreground placeholder:text-muted-foreground focus:border-primary/50";
  const uploadBtn = isDark
    ? "border-white/15 bg-white/5 text-white/80"
    : "border-border bg-secondary text-foreground";

  const handleVoiceInput = () => {
    try {
      const SR =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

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
  };

  return (
    <div className={cn("flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden", shellBg)}>
      <Header />

      <main className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col gap-2 px-3 pt-3 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">AI Studio</h1>
            <p className={cn("text-xs", muted)}>Image & video generation in one place</p>
          </div>
          <StudioModeSwitch mode={mode} onChange={setMode} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIntelligence("standard")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold transition",
              intelligence === "standard" ? chipActive : chipIdle,
            )}
          >
            Standard
          </button>
          <button
            type="button"
            onClick={() => {
              if (!hasPremium) {
                toast.error("Premium is locked. Upgrade to Premium Studio.");
                return;
              }
              setIntelligence("premium");
            }}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold transition",
              intelligence === "premium"
                ? "bg-[#FF6A1A]/25 text-[#FF6A1A]"
                : chipIdle,
            )}
          >
            Premium{!hasPremium ? " 🔒" : ""}
          </button>

          <span className={cn("mx-1 h-4 w-px", isDark ? "bg-white/15" : "bg-border")} />

          <button
            type="button"
            onClick={() => setComposerMode("auto")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold transition",
              composerMode === "auto" ? chipActive : chipIdle,
            )}
          >
            Auto
          </button>
          <button
            type="button"
            onClick={() => setComposerMode("composer")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition",
              composerMode === "composer" ? chipActive : chipIdle,
            )}
          >
            <Settings2 className="h-3 w-3" />
            Composer
          </button>

          <button
            type="button"
            onClick={handleVoiceInput}
            className={cn(
              "ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition",
              uploadBtn,
            )}
            aria-label="Voice input"
          >
            <Mic className="h-4 w-4" />
          </button>
        </div>

        {composerMode === "composer" && (
          <div className={cn("flex flex-wrap gap-2 rounded-2xl border p-3", card)}>
            <label className="flex flex-col gap-1 text-[11px] font-medium">
              <span className={muted}>Aspect</span>
              <select
                value={aspect}
                onChange={(e) => setAspect(e.target.value)}
                className={cn("rounded-lg border px-2 py-1.5 text-xs outline-none", inputCls)}
              >
                <option value="auto">Auto</option>
                <option value="1:1">1:1</option>
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="4:3">4:3</option>
                <option value="3:2">3:2</option>
              </select>
            </label>
            {!isVideo && (
              <label className="flex flex-col gap-1 text-[11px] font-medium">
                <span className={muted}>Quality</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as "sd" | "hd")}
                  className={cn("rounded-lg border px-2 py-1.5 text-xs outline-none", inputCls)}
                >
                  <option value="sd">SD</option>
                  <option value="hd">HD</option>
                </select>
              </label>
            )}
          </div>
        )}

        <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {messages.length === 0 && (
            <div className={cn("rounded-2xl border p-4 text-sm space-y-2", card)}>
              <p className={cn("leading-relaxed", muted)}>
                {["Every great image starts with one clear idea.","Create something only you would think of.","Small prompts can make bold pictures.","Your next favorite frame is one sentence away.","Describe the feeling — the pixels will follow.","Art is just intention, sharpened.","Quiet ideas often make the loudest images.","Start simple. Let the details arrive."][Math.floor(Date.now()/60000)%8]}
              </p>
              <p className={cn("text-xs", muted)}>
                Write a prompt, optionally upload a photo or clip, then generate.
              </p>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className="space-y-2">
              {m.role === "user" && (
                <div
                  className={cn(
                    "ml-auto max-w-[90%] rounded-2xl border px-3 py-2 text-sm",
                    isDark ? "border-white/10 bg-white/10" : "border-border bg-secondary",
                  )}
                >
                  {m.mediaPreview && (
                    <button
                      type="button"
                      className="mb-2 block w-full overflow-hidden rounded-xl"
                      onClick={() => setLightboxUrl(m.mediaPreview!)}
                    >
                      {m.mediaKind === "video" ? (
                        <video src={m.mediaPreview} className="max-h-40 w-full object-cover" muted />
                      ) : (
                        <img src={m.mediaPreview} alt="" className="max-h-40 w-full object-cover" />
                      )}
                    </button>
                  )}
                  <p>{m.prompt}</p>
                </div>
              )}
              {m.role === "ai" && (
                <div className="max-w-[95%] space-y-2">
                  {m.status === "reply" && m.replyText && (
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
                  )}
                  {m.status &&
                    m.status !== "completed" &&
                    m.status !== "error" &&
                    m.status !== "reply" && (
                      <div
                        className={cn(
                          "rounded-2xl border p-3",
                          isDark ? "border-white/10 bg-black/30" : "border-border bg-secondary/50",
                        )}
                      >
                        <PixelBlockProgress
                          mode={m.genKind === "video" ? "video" : "image"}
                          statusText={m.statusText || "Working…"}
                          status={m.status}
                        />
                      </div>
                    )}
                  {m.status === "error" && (
                    <div className="space-y-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                      <p>{m.error || m.statusText}</p>
                      <Link
                        to="/pricing"
                        className="inline-flex rounded-lg bg-[#FF6A1A] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Upgrade plan
                      </Link>
                    </div>
                  )}
                  {m.status === "completed" && m.resultUrl && (
                    <div
                      className={cn(
                        "overflow-hidden rounded-2xl border shadow-lg",
                        isDark ? "border-white/12 bg-black/40" : "border-border bg-card",
                      )}
                    >
                      <button
                        type="button"
                        className="relative block w-full"
                        onClick={() => setLightboxUrl(m.resultUrl!)}
                      >
                        {m.resultKind === "video" ? (
                          <video
                            src={m.resultUrl}
                            className="max-h-[420px] w-full object-contain"
                            controls
                            playsInline
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <img
                            src={m.resultUrl}
                            alt="Generated"
                            className="max-h-[420px] w-full object-contain"
                          />
                        )}
                        <span className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white">
                          <Maximize2 className="h-4 w-4" />
                        </span>
                      </button>
                      <div
                        className={cn(
                          "flex flex-wrap gap-2 border-t p-3",
                          isDark ? "border-white/10" : "border-border",
                        )}
                      >
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8"
                          onClick={() =>
                            void triggerBrowserDownload(
                              m.resultUrl!,
                              `motio2edit-${Date.now()}.${m.resultKind === "video" ? "mp4" : "png"}`,
                            )
                          }
                        >
                          <Download className="mr-1 h-3.5 w-3.5" /> Download
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8"
                          onClick={() => {
                            setRefs([
                              {
                                id: uid(),
                                preview: m.resultUrl!,
                                kind: m.resultKind === "video" ? "video" : "image",
                              },
                            ]);
                            toast.success("Loaded for continue editing");
                          }}
                        >
                          <RotateCcw className="mr-1 h-3.5 w-3.5" /> Continue
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className={cn("z-20 shrink-0 -mx-3 border-t px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-4 sm:px-4", stickyBg)}>
          {refs.length > 0 && (
            <div className="mb-2 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {refs.map((r) => (
                <div key={r.id} className="relative h-14 w-14 shrink-0">
                  <button
                    type="button"
                    className={cn(
                      "h-full w-full overflow-hidden rounded-xl border",
                      isDark ? "border-white/15" : "border-border",
                    )}
                    onClick={() => setLightboxUrl(r.preview)}
                  >
                    {r.kind === "video" ? (
                      <video src={r.preview} className="h-full w-full object-cover" muted />
                    ) : (
                      <img src={r.preview} alt="" className="h-full w-full object-cover" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRef(r.id)}
                    className="absolute -right-1 -top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                    aria-label="Remove"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Two-state responsive prompt bar */}
          <div
            data-expanded={composing}
            data-mode={isVideo ? "video" : "image"}
            style={{
              "--accent": isVideo ? "#e5322d" : "#FF6A1A",
              gridTemplateAreas: composing
                ? '"input input" "upload generate"'
                : '"upload input generate"',
              gridTemplateColumns: composing
                ? "auto minmax(0, 1fr)"
                : "auto minmax(0, 1fr) auto",
              gridTemplateRows: composing ? "auto auto" : "auto",
            } as React.CSSProperties}
            className={cn(
              "grid min-w-0 items-center gap-1.5 rounded-2xl border p-1.5 transition-all duration-[180ms] ease-in-out focus-within:ring-1 focus-within:ring-[var(--accent)]",
              isDark
                ? "border-white/12 bg-white/[0.06] text-white"
                : "border-border bg-secondary/50 text-foreground",
            )}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => onPickFiles(e.target.files)}
            />

            <textarea
              ref={promptRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onFocus={() => setPromptFocused(true)}
              onBlur={() => {
                if (!prompt.trim()) setPromptFocused(false);
              }}
              rows={composing ? 2 : 1}
              placeholder={
                isVideo
                  ? "Describe the video you want…"
                  : "Describe the image or edit you want…"
              }
              style={{
                gridArea: "input",
                maxHeight: "136px",
              }}
              className={cn(
                "w-full min-w-0 resize-none bg-transparent px-2 py-2 text-sm leading-5 outline-none",
                "min-h-[40px] max-h-[136px] overflow-y-auto",
                composing
                  ? "whitespace-pre-wrap"
                  : "whitespace-nowrap text-ellipsis overflow-hidden",
                isDark
                  ? "placeholder:text-white/35"
                  : "placeholder:text-muted-foreground",
              )}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!generateBusy) void runGenerate();
                }
              }}
            />

            <button
              type="button"
              style={{ gridArea: "upload" }}
              onClick={() => fileRef.current?.click()}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition",
                uploadBtn,
              )}
              aria-label="Upload image or video"
            >
              <Upload className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              style={{
                gridArea: "generate",
                backgroundColor: "var(--accent)",
              }}
              disabled={generateBusy}
              onClick={() => void runGenerate()}
              aria-label="Generate"
              className={cn(
                "inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60",
                composing ? "px-4" : "w-10",
              )}
            >
              {generationInProgress ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {composing && <span>Generate</span>}
            </button>
          </div>

          <p className={cn("mt-1.5 text-[11px]", muted)}>
            {isVideo
              ? "Video generation uses credits from your plan."
              : "Credits are charged on the server when generation starts."}{" "}
            {!user && "Sign in required to generate."}
            {refs.length > 0 && ` · References ${refs.length}/6`}
          </p>

          {showDiscover && recentEdits.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Recent edits</p>
              <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {recentEdits.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      if (!r.output_url) return;
                      setRefs([
                        {
                          id: uid(),
                          preview: r.output_url,
                          kind: r.type?.includes("video") ? "video" : "image",
                        },
                      ]);
                      toast.success("Loaded recent edit");
                    }}
                    className={cn(
                      "h-16 w-16 shrink-0 overflow-hidden rounded-xl border",
                      isDark ? "border-white/10 bg-black/40" : "border-border bg-secondary",
                    )}
                  >
                    {r.type?.includes("video") ? (
                      <video src={r.output_url || undefined} className="h-full w-full object-cover" muted />
                    ) : (
                      <img src={r.output_url || ""} alt="" className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showDiscover && (
            <div className="mt-3 space-y-2">
              <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Discover</p>
              <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {DISCOVER_ITEMS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setLightboxUrl(d.url)}
                    className={cn(
                      "h-20 w-28 shrink-0 overflow-hidden rounded-xl border",
                      isDark ? "border-white/10 bg-black/30" : "border-border bg-secondary",
                    )}
                  >
                    <img src={d.url} alt={d.info} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {showDiscover && (
            <p className={cn("mt-2 pb-1 text-center text-[11px]", muted)}>
              Results can vary. Review before sharing. Generations use credits on your plan.
            </p>
          )}
        </div>
      </main>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size"
            className="max-h-[90vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
