   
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

  // Keep Discover visible while the user types. It disappears after a chat message is sent.
  const showDiscover = messages.length === 0;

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

  // Smoothly resize the prompt from one line to a maximum of four visible lines.
  useEffect(() => {
    const el = promptRef.current;
    if (!el) return;

    const lineHeight = 22;
    const verticalPadding = 16;
    const minHeight = lineHeight + verticalPadding;
    const maxHeight = lineHeight * 4 + verticalPadding;

    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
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
      if (prev.length + next.length > 6) toast.message("Max 6 reference images.");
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
    if (!isVideo && imageSlotsFull) {
      toast.message("Up to 4 image generations at once — wait for one to finish.");
      return;
    }
    if (isVideo && generatingVideo) {
      toast.message("A video is already generating.");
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

      };
      const aiId = uid();
      setMessages((prev) =>
        [
          ...prev,
          userMsg,
          {
            id: aiId,
            role: "ai",
            status: "preparing",
            statusText: "Starting video request…",
            genKind: "video" as const,
          },
        ].slice(-MAX_CHAT_MESSAGES),
      );
      setPrompt("");
      setPromptFocused(false);
      setTimeout(() => {
        updateAiMessage(aiId, {
          status: "error",
          statusText:
            "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
          error:
            "Video needs a paid plan to fulfill this request. Upgrade to unlock Video Studio.",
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
        const who = (profile.display_name || profile.email || "creator").split("@")[0];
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

    const runId = ++runIdRef.current;
    if (isVideo) setGeneratingVideo(true);
    else setActiveImageJobs((n) => n + 1);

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
    setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
    setPrompt("");
    setPromptFocused(false);
    startGeneration(isVideo ? "video" : "image", "/studio");

    try {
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

      if (runId !== runIdRef.current) return;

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
              mode: videoMode,
              mediaUrl,
              duration: 5,
              studioTier,
              referenceUrls: extraUrls.length ? extraUrls : undefined,
              aspectRatio: composerMode === "composer" ? aspect : undefined,
            }
          : {
              type: "image" as const,
              prompt: text,
              mediaUrl,
              studioTier,
              referenceUrls: extraUrls.length ? extraUrls : undefined,
              aspectRatio: composerMode === "composer" ? aspect : undefined,
              imageQuality: quality,
            },
      });

      if (runId !== runIdRef.current) return;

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
      endGeneration();
      if (isVideo) setGeneratingVideo(false);
      else setActiveImageJobs((n) => Math.max(0, n - 1));
    }
  };

  void forceAuthShell;

  const shellBg = isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground";
  const muted = isDark ? "text-white/55" : "text-foreground/70";
  const glass = isDark
    ? "border-white/10 bg-black/40 backdrop-blur-xl"
    : "border-border bg-card backdrop-blur-xl shadow-sm";
  const uploadBtn = isDark
    ? "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
    : "border-border bg-secondary text-foreground hover:bg-secondary/80";

  return (
    <div className={cn("flex min-h-[100dvh] flex-col", shellBg)}>
      <Header />

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-3 pb-4 pt-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <StudioModeSwitch mode={mode} onChange={setMode} />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIntelligence("standard")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                intelligence === "standard"
                  ? "bg-[#FF6A1A] text-white"
                  : isDark
                    ? "bg-white/10 text-white/70"
                    : "bg-secondary text-foreground/75",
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
                  ? "bg-[#FF6A1A] text-white"
                  : isDark
                    ? "bg-white/10 text-white/70"
                    : "bg-secondary text-foreground/75",
              )}
            >
              Premium{!hasPremium ? " 🔒" : ""}
            </button>
            <button
              type="button"
              onClick={() => setComposerMode("auto")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                composerMode === "auto"
                  ? isDark
                    ? "bg-white/20 text-white"
                    : "bg-[#FF6A1A] text-white"
                  : isDark
                    ? "bg-white/5 text-white/55"
                    : "bg-secondary text-foreground/75",
              )}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => setComposerMode("composer")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                composerMode === "composer"
                  ? isDark
                    ? "bg-white/20 text-white"
                    : "bg-[#FF6A1A] text-white"
                  : isDark
                    ? "bg-white/5 text-white/55"
                    : "bg-secondary text-foreground/75",
              )}
            >
              Composer
            </button>
          </div>
        </div>

        {composerMode === "composer" && (
          <div className={cn("mb-2 flex flex-wrap gap-2 rounded-2xl border p-2", glass)}>
            <select
              value={aspect}
              onChange={(e) => setAspect(e.target.value)}
              className={cn(
                "rounded-lg border px-2 py-1 text-xs",
                isDark ? "border-white/15 bg-black/40" : "border-border bg-background",
              )}
            >
              <option value="auto">Aspect auto</option>
              <option value="1:1">1:1</option>
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
            </select>
            {!isVideo && (
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as "sd" | "hd")}
                className={cn(
                  "rounded-lg border px-2 py-1 text-xs",
                  isDark ? "border-white/15 bg-black/40" : "border-border bg-background",
                )}
              >
                <option value="sd">SD</option>
                <option value="hd">HD</option>
              </select>
            )}
          </div>
        )}

        <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-3">
          {messages.length === 0 && (
            <>
              <div className={cn("rounded-2xl border px-4 py-6 text-center text-sm", glass, muted)}>
                Describe an image or video, or upload a reference to begin.
              </div>

              {/* Guest-facing Instant Photoshopper option stays inside the chat, not a promo card. */}
              {!user && (
                <div
                  className={cn(
                    "max-w-[95%] rounded-2xl border px-3 py-3 text-sm",
                    isDark
                      ? "border-white/10 bg-black/30 text-white/85"
                      : "border-border bg-secondary/60 text-foreground",
                  )}
                >
                  <p className="font-semibold">Need a professional photo edit?</p>
                  <p className={cn("mt-1 text-xs leading-relaxed", muted)}>
                    Ask a human editing expert to help with your photo or video.
                  </p>
                  <Link
                    to="/instant-photoshopper"
                    className="mt-2 inline-flex rounded-full bg-[#FF6A1A] px-3 py-2 text-xs font-semibold text-white"
                  >
                    Ask Instant Photoshopper
                  </Link>
                </div>
              )}
            </>
          )}

          {messages.map((m) => (
            <div key={m.id} className="space-y-2">
              {m.role === "user" && (
                <div
                  className={cn(
                    "ml-auto w-fit max-w-[85%] rounded-2xl border px-3 py-1.5 text-sm",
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
                            alt="Result"
                            className="max-h-[420px] w-full object-contain"
                          />
                        )}
                      </button>
                      <div className="flex items-center gap-2 p-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8"
                          onClick={() =>
                            triggerBrowserDownload(
                              m.resultUrl!,
                              m.resultKind === "video"
                                ? "motio2edit-video.mp4"
                                : "motio2edit-image.png",
                            )
                          }
                        >
                          <Download className="mr-1 h-3.5 w-3.5" />
                          Download
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8"
                          onClick={() => setLightboxUrl(m.resultUrl!)}
                        >
                          <Maximize2 className="mr-1 h-3.5 w-3.5" />
                          Full
                        </Button>
                      </div>

                      {/* Human editing option appears as a message below the generated output. */}
                      <div
                        className={cn(
                          "mx-2 mb-2 rounded-xl border p-3",
                          isDark
                            ? "border-white/10 bg-white/[0.04]"
                            : "border-border bg-secondary/50",
                        )}
                      >
                        <p className="text-sm font-semibold">
                          Not happy with your result?
                        </p>
                        <p className={cn("mt-1 text-xs leading-relaxed", muted)}>
                          Ask our human editing experts to improve your photo or video.
                        </p>
                        <Link
                          to="/instant-photoshopper"
                          className="mt-2 inline-flex rounded-full bg-[#FF6A1A] px-3 py-2 text-xs font-semibold text-white"
                        >
                          Ask Instant Photoshopper
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {refs.length > 0 && (
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
            {refs.map((r) => (
              <div
                key={r.id}
                className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15"
              >
                {r.kind === "video" ? (
                  <video src={r.preview} className="h-full w-full object-cover" muted />
                ) : (
                  <img src={r.preview} alt="" className="h-full w-full object-cover" />
                )}
                <button
                  type="button"
                  onClick={() => removeRef(r.id)}
                  className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white"
                  aria-label="Remove reference"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className={cn("rounded-2xl border p-2 transition-all duration-200 ease-out", glass)}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => onPickFiles(e.target.files)}
          />

          <div
            className="grid items-end gap-2"
            style={{
              gridTemplateColumns: "auto minmax(0, 1fr) auto auto",
              gridTemplateAreas: '"upload prompt mic generate"',
            }}
          >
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

            <textarea
              ref={promptRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onFocus={() => setPromptFocused(true)}
              onBlur={() => setPromptFocused(false)}
              placeholder={isVideo ? "Describe your video…" : "Describe your image…"}
              rows={1}
              style={{
                gridArea: "prompt",
                minHeight: "38px",
                maxHeight: "104px",
                transition: "height 180ms ease",
              }}
              className={cn(
                "w-full min-w-0 resize-none overflow-y-hidden rounded-xl border-0 bg-transparent px-2 py-2 text-sm leading-[22px] outline-none",
                "whitespace-pre-wrap break-words",
                "focus-visible:ring-0 focus-visible:ring-offset-0",
                isDark
                  ? "text-white placeholder:text-white/35"
                  : "text-foreground placeholder:text-foreground/45",
              )}
            />

            <div
              style={{ gridArea: "mic" }}
              className="flex items-end justify-center self-end"
            >
              <VoiceInputButton
                disabled={generateBusy}
                onTranscript={(t) => {
                  setPrompt((prev) => (prev ? `${prev.trim()} ${t}` : t));
                  setPromptFocused(true);
                }}
              />
            </div>

            {/* Generation is triggered ONLY by this button. Enter inserts a new line. */}
            <button
              type="button"
              style={{
                gridArea: "generate",
                backgroundColor: "#FF6A1A",
              }}
              disabled={generateBusy}
              onClick={() => void runGenerate()}
              aria-label="Generate"
              className={cn(
                "inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-semibold text-white shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-60",
                composing ? "px-4" : "w-10",
              )}
            >
              {(isVideo ? generatingVideo : activeImageJobs > 0) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {composing && <span>Generate</span>}
            </button>
          </div>

          {(refs.length > 0 || !user) && (
            <p className={cn("mt-1.5 text-[11px]", muted)}>
              {!user && "Sign in required to generate."}
              {refs.length > 0 && `${!user ? " · " : ""}Photos ${refs.length}/6`}
            </p>
          )}
        </div>

        {/* Discover stays visible while typing; expanding the prompt pushes it down smoothly. */}
        {showDiscover && (
          <div className="mt-3 space-y-2 transition-all duration-200 ease-out">
            <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>
              Discover
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {DISCOVER_ITEMS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    if (d.prompt) setPrompt(d.prompt);
                    setPromptFocused(true);
                    promptRef.current?.focus();
                  }}
                  className={cn(
                    "overflow-hidden rounded-xl border text-left transition-all duration-200 hover:scale-[1.02]",
                    isDark ? "border-white/10" : "border-border",
                  )}
                >
                  <div className="relative aspect-square w-full">
                    <img
                      src={d.url}
                      alt={d.info}
                      className="absolute inset-0 h-full w-full object-contain object-center"
                      loading="lazy"
                      onError={(e) => {
                        const el = e.currentTarget;
                        el.style.display = "none";
                        const parent = el.closest("button");
                        if (parent) parent.style.display = "none";
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
            <p className={cn("text-center text-[11px]", muted)}>
              Results can vary. Review before sharing. Generations use credits on your plan.
            </p>
          </div>
        )}
      </div>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size"
            className="max-h-[90dvh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
