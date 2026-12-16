/**
 * Motio2edit AI Studio — guests + signed-in. generateMedia backend.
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
} from "lucide-react";
import { toast } from "sonner";

import { Header } from "@/components/Header";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { PixelBlockProgress } from "@/components/studio/PixelBlockProgress";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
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
import { getOfficialDiscoverImageSamples } from "@/lib/discover-r2-samples";

type Intelligence = "standard" | "premium";
type ComposerMode = "auto" | "composer";

type StudioMessage = {
  id: string;
  role: "user" | "ai";
  prompt?: string;
  mediaPreview?: string | null;
  mediaKind?: "image" | "video" | null;
  status?: "preparing" | "submitting" | "generating" | "finalizing" | "completed" | "error";
  statusText?: string;
  resultUrl?: string | null;
  resultKind?: "image" | "video";
  error?: string;
};

type RefItem = {
  id: string;
  file?: File;
  preview: string;
  kind: "image" | "video";
};

const DISCOVER_ITEMS = getOfficialDiscoverImageSamples().map((s) => ({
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
    reply: "Happy Holi! 🎨✨ Colorful prompts welcome — describe a scene and generate.",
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
  void forceAuthShell;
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
  // Show Discover on first visit (empty). Hide when typed/uploaded or after messages.
  const showDiscover = !hasPromptContent && messages.length === 0;

  const muted = isDark ? "text-white/45" : "text-muted-foreground";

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
    let sawVideo = false;
    let sawImage = false;
    for (const file of list) {
      const isVid = file.type.startsWith("video/");
      const isImg = file.type.startsWith("image/");
      if (!isVid && !isImg) continue;
      if (isVid) sawVideo = true;
      if (isImg) sawImage = true;
      next.push({
        id: uid(),
        file,
        preview: URL.createObjectURL(file),
        kind: isVid ? "video" : "image",
      });
    }
    // Image-only uploads must never flip to Video mode
    if (sawVideo && !sawImage) setMode("video");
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
    if (!text && refs.length === 0) {
      toast.error("Enter a prompt or add a reference.");
      return;
    }

    // Light agent replies for short greetings (no credit spend)
    if (text && refs.length === 0 && !isVideo) {
      const agent = tryAgentReply(text);
      if (agent) {
        setMessages((prev) =>
          [
            ...prev,
            { id: uid(), role: "user", prompt: text },
            {
              id: uid(),
              role: "ai",
              status: "completed",
              statusText: agent,
            },
          ].slice(-MAX_CHAT_MESSAGES),
        );
        setPrompt("");
        return;
      }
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
      toast.error("Video generation requires a paid plan.");
      return;
    }
    if (!isVideo) {
      const cost = imageCost;
      if (!isAdmin && (profile.credits ?? 0) < cost) {
        toast.error(`Not enough credits (~${cost}). Upgrade for more.`);
        return;
      }
    }

    const runId = ++runIdRef.current;
    if (isVideo) setGeneratingVideo(true);
    else setActiveImageJobs((n) => n + 1);

    const userMsg: StudioMessage = {
      id: uid(),
      role: "user",
      prompt: text || (hasInput ? "(reference edit)" : ""),
      mediaPreview: refs[0]?.preview ?? null,
      mediaKind: refs[0]?.kind ?? null,
    };
    const aiId = uid();
    const aiMsg: StudioMessage = {
      id: aiId,
      role: "ai",
      status: "preparing",
      statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
    };
    setMessages((prev) => [...prev, userMsg, aiMsg].slice(-MAX_CHAT_MESSAGES));
    setPrompt("");
    startGeneration(isVideo ? "video" : "image", "/studio");

    try {
      updateAiMessage(aiId, {
        status: "submitting",
        statusText: "Preparing your creative edit…",
      });

      let mediaUrl: string | undefined;
      const primary = refs[0];
      if (primary?.file) {
        mediaUrl = await uploadToStorageUtil(primary.file, profile.id);
        if (!mediaUrl?.startsWith("https://")) {
          throw new Error("Upload failed. Please re-upload and try again.");
        }
      } else if (primary?.preview?.startsWith("https://")) {
        mediaUrl = primary.preview;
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
              studioTier,
            }
          : {
              type: "image" as const,
              prompt: text,
              mediaUrl,
              studioTier,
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

  return (
    <div
      className={cn(
        "flex min-h-[100dvh] flex-col",
        isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
      )}
    >
      <Header />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-8 sm:px-4">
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
              "rounded-full px-3 py-1 text-xs font-semibold",
              intelligence === "standard"
                ? isDark
                  ? "bg-white/15 text-white"
                  : "bg-secondary text-foreground"
                : muted,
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
              "rounded-full px-3 py-1 text-xs font-semibold",
              intelligence === "premium" ? "bg-[#FF6A1A]/25 text-[#FF6A1A]" : muted,
            )}
          >
            Premium{!hasPremium ? " 🔒" : ""}
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" />

          <button
            type="button"
            onClick={() => setComposerMode("auto")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              composerMode === "auto"
                ? isDark
                  ? "bg-white/15 text-white"
                  : "bg-secondary text-foreground"
                : muted,
            )}
          >
            Auto
          </button>
          <button
            type="button"
            onClick={() => setComposerMode("composer")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              composerMode === "composer"
                ? isDark
                  ? "bg-white/15 text-white"
                  : "bg-secondary text-foreground"
                : muted,
            )}
          >
            Composer
          </button>
        </div>

        {composerMode === "composer" && (
          <div
            className={cn(
              "flex flex-wrap gap-2 rounded-2xl border p-3",
              isDark ? "border-white/10 bg-white/[0.03]" : "border-border",
            )}
          >
            {!isVideo && (
              <>
                <label className="text-xs">
                  Quality{" "}
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as "sd" | "hd")}
                    className={cn(
                      "ml-1 rounded-lg border px-2 py-1 text-xs",
                      isDark ? "border-white/15 bg-black/30" : "border-border bg-background",
                    )}
                  >
                    <option value="sd">SD</option>
                    <option value="hd">HD</option>
                  </select>
                </label>
                <label className="text-xs">
                  Aspect{" "}
                  <select
                    value={aspect}
                    onChange={(e) => setAspect(e.target.value)}
                    className={cn(
                      "ml-1 rounded-lg border px-2 py-1 text-xs",
                      isDark ? "border-white/15 bg-black/30" : "border-border bg-background",
                    )}
                  >
                    <option value="auto">Auto</option>
                    <option value="1:1">1:1</option>
                    <option value="16:9">16:9</option>
                    <option value="9:16">9:16</option>
                    <option value="4:5">4:5</option>
                  </select>
                </label>
              </>
            )}
          </div>
        )}

        <div ref={listRef} className="flex min-h-[160px] flex-1 flex-col gap-3 overflow-y-auto">
          {messages.length === 0 && (
            <div
              className={cn(
                "rounded-2xl border p-4 text-sm",
                isDark
                  ? "border-white/10 bg-white/[0.03] text-white/55"
                  : "border-border text-muted-foreground",
              )}
            >
              Write a prompt, optionally upload a photo or clip, then generate.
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
                    <div className="mb-2 overflow-hidden rounded-xl">
                      {m.mediaKind === "video" ? (
                        <video src={m.mediaPreview} className="max-h-40 w-full object-cover" muted />
                      ) : (
                        <img src={m.mediaPreview} alt="" className="max-h-40 w-full object-cover" />
                      )}
                    </div>
                  )}
                  <p>{m.prompt}</p>
                </div>
              )}
              {m.role === "ai" && (
                <div className="max-w-[95%] space-y-2">
                  {m.status && m.status !== "completed" && m.status !== "error" && (
                    <div
                      className={cn(
                        "rounded-2xl border p-3",
                        isDark ? "border-white/10 bg-black/30" : "border-border",
                      )}
                    >
                      <PixelBlockProgress
                        mode={isVideo ? "video" : "image"}
                        statusText={m.statusText || "Working…"}
                      />
                    </div>
                  )}
                  {m.status === "completed" && !m.resultUrl && m.statusText && (
                    <div
                      className={cn(
                        "rounded-2xl border px-3 py-2 text-sm",
                        isDark ? "border-white/10 bg-white/[0.06]" : "border-border bg-card",
                      )}
                    >
                      {m.statusText}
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
                      {m.resultKind === "video" ? (
                        <video
                          src={m.resultUrl}
                          className="max-h-[420px] w-full object-contain"
                          controls
                          playsInline
                        />
                      ) : (
                        <img
                          src={m.resultUrl}
                          alt="Generated"
                          className="max-h-[420px] w-full cursor-zoom-in object-contain"
                          onClick={() => setLightboxUrl(m.resultUrl!)}
                        />
                      )}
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
                            setMode(m.resultKind === "video" ? "video" : "image");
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

        <div
          className={cn(
            "sticky bottom-0 z-20 -mx-3 border-t px-3 py-3 backdrop-blur sm:-mx-4 sm:px-4",
            isDark ? "border-white/10 bg-[#0E0C0A]/95" : "border-border bg-background/95",
          )}
        >
          {refs.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {refs.map((r) => (
                <div
                  key={r.id}
                  className="relative h-14 w-14 overflow-hidden rounded-xl border border-white/15"
                >
                  {r.kind === "video" ? (
                    <video src={r.preview} className="h-full w-full object-cover" muted />
                  ) : (
                    <img src={r.preview} alt="" className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeRef(r.id)}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5"
                    aria-label="Remove reference"
                  >
                    <X className="h-3 w-3 text-white" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={clearRefs} className={cn("text-[11px] underline", muted)}>
                Clear
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => onPickFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                isDark ? "border-white/15 bg-white/5" : "border-border bg-secondary",
              )}
              aria-label="Upload image or video"
            >
              <Upload className="h-5 w-5 opacity-80" />
            </button>

            <textarea
              ref={promptRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onFocus={() => setPromptFocused(true)}
              onBlur={() => setPromptFocused(false)}
              rows={2}
              placeholder={
                isVideo ? "Describe the video you want…" : "Describe the image or edit you want…"
              }
              className={cn(
                "min-h-[44px] flex-1 resize-none rounded-2xl border px-3 py-2.5 text-sm outline-none focus:border-[#FF6A1A]/50",
                isDark
                  ? "border-white/12 bg-white/[0.06] text-white placeholder:text-white/35"
                  : "border-border bg-background placeholder:text-muted-foreground",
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
              disabled={generateBusy}
              onClick={() => void runGenerate()}
              className={cn(
                "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60",
                isVideo ? "bg-rose-600" : "bg-[#FF6A1A]",
              )}
            >
              {generateBusy ? (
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
              {refs.length > 0 && `${!user ? " · " : ""}References ${refs.length}/6`}
            </p>
          )}
        </div>

        {showDiscover && (
          <div className="mt-3 space-y-2">
            <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Discover</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {DISCOVER_ITEMS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    // Official image sample only — never force Video mode
                    setMode("image");
                    if (d.prompt) setPrompt(d.prompt);
                    setRefs((prev) => {
                      const exists = prev.some((r) => r.preview === d.url);
                      if (exists) return prev;
                      const next: RefItem = {
                        id: uid(),
                        preview: d.url,
                        kind: "image",
                      };
                      return [...prev, next].slice(0, 6);
                    });
                    setPromptFocused(true);
                  }}
                  className={cn(
                    "overflow-hidden rounded-xl border text-left",
                    isDark ? "border-white/10" : "border-border",
                  )}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-black/20">
                    <img
                      src={d.url}
                      alt={d.info}
                      className="absolute inset-0 h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        el.style.opacity = "0.15";
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
            <p className={cn("text-center text-[11px]", muted)}>
              Results can vary. Review before sharing.
            </p>
          </div>
        )}

        {recentEdits.length > 0 && (
          <div className="space-y-2">
            <p className={cn("text-xs font-medium uppercase tracking-wide", muted)}>Recent edits</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentEdits.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    if (!r.output_url) return;
                    const kind = r.type?.includes("video") ? "video" : "image";
                    setMode(kind);
                    setRefs([{ id: uid(), preview: r.output_url, kind }]);
                    toast.success("Loaded recent edit");
                  }}
                  className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40"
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
      </main>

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
            alt=""
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
