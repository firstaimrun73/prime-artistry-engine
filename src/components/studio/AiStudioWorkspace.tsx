/**
 * Motio2edit AI Studio — unified workspace for guests and signed-in users.
 * Chat-style generation stays inside Studio (no separate result page).
 * Backend: existing generateMedia + locked image/video registries.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  Info,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  Image as ImageIcon,
  Video,
  Save,
} from "lucide-react";
import { toast } from "sonner";

import { Header } from "@/components/Header";
import { StudioModeSwitch, studioAccent, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { generateMedia } from "@/lib/generate.functions";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo, shouldShowAds } from "@/lib/policy";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { cn } from "@/lib/utils";
import { startGeneration, endGeneration } from "@/lib/generation-status";

type Intelligence = "standard" | "premium";
type WorkspaceMode = "auto" | "composer";
type MessageRole = "user" | "ai";

type StudioMessage = {
  id: string;
  role: MessageRole;
  prompt?: string;
  mediaPreview?: string | null;
  mediaKind?: "image" | "video" | null;
  status?: "preparing" | "submitting" | "generating" | "finalizing" | "completed" | "error";
  statusText?: string;
  resultUrl?: string | null;
  resultKind?: "image" | "video";
  error?: string;
};

const IMAGE_SUGGESTIONS = [
  "Make this cinematic with dramatic lighting",
  "Remove the background cleanly",
  "Enhance portrait detail and skin tones",
  "Convert to a clean product shot",
  "Apply a soft film look",
];

const VIDEO_SUGGESTIONS = [
  "Gentle camera push-in, natural motion",
  "Cinematic slow pan with soft light",
  "Product spin, studio lighting",
  "Subtle parallax depth from this image",
  "Smooth transition, documentary feel",
];

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function StageProgress({
  accent,
  statusText,
}: {
  accent: string;
  statusText: string;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-4 shadow-xl backdrop-blur-xl"
      style={{ boxShadow: `0 0 0 1px ${accent}22, 0 12px 40px ${accent}18` }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div
          className="absolute inset-0 animate-pulse"
          style={{
            backgroundImage: `radial-gradient(circle at 20% 30%, ${accent}33 0, transparent 40%), radial-gradient(circle at 80% 70%, ${accent}22 0, transparent 45%)`,
          }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(110deg,transparent_40%,rgba(255,255,255,0.06)_50%,transparent_60%)] bg-[length:200%_100%] animate-[shimmer_2.2s_ease_infinite]" />
      </div>
      <div className="relative flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
          style={{ backgroundColor: accent }}
        >
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{statusText}</p>
          <p className="mt-0.5 text-[11px] text-white/45">
            Progress is stage-based — provider does not stream a live percentage.
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full w-2/3 animate-pulse rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AiStudioWorkspace({
  initialMode = "image",
  forceAuthShell = false,
}: {
  initialMode?: StudioMode;
  /** When true (authenticated /editor), skip guest-only chrome differences */
  forceAuthShell?: boolean;
}) {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const generate = useServerFn(generateMedia);
  const fileRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [intelligence, setIntelligence] = useState<Intelligence>("standard");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("auto");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [inputPreview, setInputPreview] = useState<string | null>(null);
  const [inputFile, setInputFile] = useState<File | null>(null);
  const [inputKind, setInputKind] = useState<"image" | "video" | null>(null);
  const [videoDuration, setVideoDuration] = useState<5 | 10>(5);
  const [generating, setGenerating] = useState(false);
  const runIdRef = useRef(0);

  const accent = studioAccent(mode);
  const isVideo = mode === "video";
  const isAdmin = isAdminEmail(profile?.email);
  const isGuest = !user;
  const signedIn = !!user && !!profile;

  const videoOk = canAccessVideo({
    plan: profile?.plan,
    email: profile?.email,
    isAdmin,
  });

  const showAds =
    !loading &&
    shouldShowAds({
      plan: profile?.plan,
      email: profile?.email,
      isAdmin,
      isGuest: !user,
    });

  const suggestions = isVideo ? VIDEO_SUGGESTIONS : IMAGE_SUGGESTIONS;

  const imageCost = useMemo(() => {
    const hasImage = !!inputPreview || !!inputFile;
    return quoteStandardCredits({
      mode: hasImage ? "image_to_image" : "text_to_image",
      imageQuality: "hd",
    }).credits;
  }, [inputPreview, inputFile]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, generating]);

  // Clear temporary conversation when leaving Studio
  useEffect(() => {
    return () => {
      runIdRef.current++;
      if (inputPreview?.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(inputPreview);
        } catch {
          /* ignore */
        }
      }
    };
  }, [inputPreview]);

  const goAuth = useCallback(
    (opts?: { prompt?: string }) => {
      try {
        sessionStorage.setItem("motio2edit-mode", mode);
        const p = (opts?.prompt ?? prompt).trim();
        if (p) {
          sessionStorage.setItem(
            "motio2edit-preset",
            JSON.stringify({ prompt: p, mode }),
          );
        }
      } catch {
        /* ignore */
      }
      void navigate({
        to: "/auth",
        search: { redirect: "/editor", mode: "signin" as const },
      });
    },
    [mode, prompt, navigate],
  );

  const clearInput = () => {
    if (inputPreview?.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(inputPreview);
      } catch {
        /* ignore */
      }
    }
    setInputPreview(null);
    setInputFile(null);
    setInputKind(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (isGuest) {
      // Allow local preview for exploration; generation still requires auth
    }

    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (isVideo) {
      if (!isImg && !isVid) {
        toast.error("Upload an image (image-to-video) or a video (video-to-video).");
        return;
      }
    } else if (!isImg) {
      toast.error("Image Studio accepts images only.");
      return;
    }
    if (file.size > 80 * 1024 * 1024) {
      toast.error("File is too large (max 80 MB).");
      return;
    }

    if (inputPreview?.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(inputPreview);
      } catch {
        /* ignore */
      }
    }
    const url = URL.createObjectURL(file);
    setInputPreview(url);
    setInputFile(file);
    setInputKind(isVid ? "video" : "image");
    toast.success(isVid ? "Video ready" : "Photo ready");
  };

  const updateAiMessage = (id: string, patch: Partial<StudioMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const runGenerate = async () => {
    const text = prompt.trim();
    if (!text && !inputFile && !inputPreview) {
      toast.error("Add a prompt or upload media first.");
      return;
    }
    if (!text) {
      toast.error("Enter a short prompt describing what you want.");
      return;
    }

    if (isGuest) {
      goAuth({ prompt: text });
      return;
    }

    if (!profile) {
      toast.error("Still loading your account… try again in a moment.");
      return;
    }

    if (isVideo && !videoOk && !isAdmin) {
      toast.error("Video generation requires a paid plan.");
      return;
    }

    if (!isVideo) {
      const cost = imageCost;
      if (!isAdmin && (profile.credits ?? 0) < cost) {
        toast.error(`Not enough credits. This costs about ${cost} credits.`);
        return;
      }
    }

    const runId = ++runIdRef.current;
    setGenerating(true);

    const userMsg: StudioMessage = {
      id: uid(),
      role: "user",
      prompt: text,
      mediaPreview: inputPreview,
      mediaKind: inputKind,
    };
    const aiId = uid();
    const aiMsg: StudioMessage = {
      id: aiId,
      role: "ai",
      status: "preparing",
      statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setPrompt("");

    startGeneration(isVideo ? "video" : "image", "/studio");

    try {
      updateAiMessage(aiId, {
        status: "submitting",
        statusText: "Preparing your creative edit…",
      });

      let mediaUrl: string | undefined;
      if (inputFile) {
        mediaUrl = await uploadToStorageUtil(inputFile, profile.id);
        if (!mediaUrl?.startsWith("https://")) {
          throw new Error("Upload failed. Please re-upload and try again.");
        }
      } else if (inputPreview?.startsWith("https://")) {
        mediaUrl = inputPreview;
      }

      if (runId !== runIdRef.current) return;

      updateAiMessage(aiId, {
        status: "generating",
        statusText: isVideo ? "Generating your video…" : "Generating your result…",
      });

      // Image: standard | premium (schema: standard | pro | premium)
      // Premium maps to "pro" to hit locked Premium models.
      const studioTier =
        intelligence === "premium" ? ("pro" as const) : ("standard" as const);

      let videoMode: "text" | "image" | "video" = "text";
      if (isVideo) {
        if (inputKind === "video") videoMode = "video";
        else if (inputKind === "image" || mediaUrl) videoMode = "image";
        else videoMode = "text";
      }

      const res = await generate({
        data: isVideo
          ? {
              type: "video" as const,
              prompt: text,
              imageUrl: mediaUrl ?? null,
              videoMode,
              videoProductMode: intelligence,
              videoDuration,
              videoResolution: intelligence === "premium" ? "720p" : "480p",
              videoAspect: "16:9",
              videoGenerateAudio: false,
              workspaceMode,
            }
          : {
              type: "image" as const,
              prompt: text,
              imageUrl: mediaUrl ?? null,
              aspectRatio: "1:1",
              imageQuality: "hd",
              studioTier,
              workspaceMode,
              keepWatermark:
                (profile.plan === "free" || !profile.plan) && !isAdmin ? true : false,
            },
      });

      if (runId !== runIdRef.current) return;

      const url =
        (res as { outputUrl?: string })?.outputUrl ||
        (res as { url?: string })?.url ||
        null;
      if (!url) throw new Error("No result returned. Try again.");

      updateAiMessage(aiId, {
        status: "completed",
        statusText: "Completed",
        resultUrl: url,
        resultKind: isVideo ? "video" : "image",
      });
      await refreshProfile?.();
      toast.success(isVideo ? "Video ready" : "Image ready");
      endGeneration();
    } catch (err) {
      if (runId !== runIdRef.current) return;
      const msg = err instanceof Error ? err.message : "Generation failed. Credits were not charged.";
      updateAiMessage(aiId, {
        status: "error",
        statusText: "Something went wrong",
        error: msg,
      });
      endGeneration();
      toast.error(msg);
    } finally {
      if (runId === runIdRef.current) setGenerating(false);
    }
  };

  const startNew = () => {
    runIdRef.current++;
    setMessages([]);
    setPrompt("");
    clearInput();
    setGenerating(false);
    endGeneration();
  };

  const onModeChange = (next: StudioMode) => {
    if (generating) {
      toast.message("Wait for the current generation to finish.");
      return;
    }
    setMode(next);
    clearInput();
  };

  if (loading && forceAuthShell) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A]">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-[#0E0C0A] text-[#F5F1EC]"
      data-studio-mode={mode}
    >
      <Header />

      {/* Sticky mode bar */}
      <div className="sticky top-14 z-30 border-b border-white/10 bg-black/50 px-3 py-2.5 backdrop-blur-2xl sm:top-16">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white">
              AI Studio{" "}
              <span className="font-medium text-white/50">· {isVideo ? "Video" : "Image"}</span>
            </p>
            {signedIn && (
              <p className="text-[11px] text-white/40 tabular-nums">
                {isAdmin ? "∞" : profile?.credits ?? 0} credits
              </p>
            )}
          </div>
          <StudioModeSwitch mode={mode} onChange={onModeChange} />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-28 sm:px-4">
        {/* Conversation */}
        {messages.length > 0 && (
          <div className="space-y-4">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] space-y-2 rounded-2xl border border-white/12 bg-white/5 p-3 text-right">
                    {m.mediaPreview && (
                      <div className="overflow-hidden rounded-xl border border-white/10">
                        {m.mediaKind === "video" ? (
                          <video src={m.mediaPreview} className="max-h-48 w-full object-contain" controls muted />
                        ) : (
                          <img src={m.mediaPreview} alt="" className="max-h-48 w-full object-contain" />
                        )}
                      </div>
                    )}
                    {m.prompt && <p className="text-sm text-white/90">{m.prompt}</p>}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start">
                  <div className="max-w-[92%] space-y-2">
                    {m.status && m.status !== "completed" && m.status !== "error" && (
                      <StageProgress accent={accent} statusText={m.statusText || "Working…"} />
                    )}
                    {m.status === "error" && (
                      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                        {m.error || m.statusText}
                      </div>
                    )}
                    {m.status === "completed" && m.resultUrl && (
                      <div className="overflow-hidden rounded-2xl border border-white/12 bg-black/40 shadow-lg">
                        {m.resultKind === "video" ? (
                          <video src={m.resultUrl} className="max-h-[420px] w-full object-contain" controls playsInline />
                        ) : (
                          <img src={m.resultUrl} alt="Generated" className="max-h-[420px] w-full object-contain" />
                        )}
                        <div className="flex flex-wrap gap-2 border-t border-white/10 p-3">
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
                              setInputPreview(m.resultUrl!);
                              setInputFile(null);
                              setInputKind(m.resultKind === "video" ? "video" : "image");
                              toast.success("Loaded for continue editing");
                            }}
                          >
                            <Save className="mr-1 h-3.5 w-3.5" /> Continue
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8" onClick={() => void runGenerate()}>
                            <Sparkles className="mr-1 h-3.5 w-3.5" /> Generate again
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {/* Upload canvas */}
        <div
          className={cn(
            "relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed transition",
            "border-white/20 bg-white/[0.03]",
          )}
        >
          {inputPreview ? (
            <>
              {inputKind === "video" ? (
                <video src={inputPreview} className="absolute inset-0 h-full w-full object-contain" controls muted />
              ) : (
                <img src={inputPreview} alt="Upload preview" className="absolute inset-0 h-full w-full object-contain" />
              )}
              <div className="absolute right-2 top-2 flex gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 bg-black/60 text-white hover:bg-black/80"
                  onClick={() => fileRef.current?.click()}
                  disabled={generating}
                >
                  Replace
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8 bg-black/60 text-white hover:bg-black/80"
                  onClick={clearInput}
                  disabled={generating}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-col items-center gap-3 px-4 py-8"
              disabled={generating}
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg"
                style={{ backgroundColor: accent }}
              >
                <Upload className="h-6 w-6" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-white">
                  {isVideo ? "Upload image or video" : "Upload a photo or start from text"}
                </p>
                <p className="mt-1 text-xs text-white/45">
                  {isGuest
                    ? `Sign in to generate · ${isVideo ? "PNG, JPG, MP4" : "PNG, JPG, WEBP"}`
                    : isVideo
                      ? "Image-to-video or video-to-video · PNG, JPG, MP4"
                      : "PNG, JPG, WEBP"}
                </p>
              </div>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept={isVideo ? "image/*,video/*" : "image/*"}
            className="hidden"
            onChange={onFile}
          />
        </div>

        {/* Prompt composer */}
        <div className="rounded-2xl border border-white/12 bg-black/40 p-3 shadow-lg backdrop-blur-xl">
          <div className="flex items-end gap-2">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 hover:bg-white/10"
              aria-label="Voice input"
              onClick={() => toast.message("Microphone: use your keyboard for now, or enable browser speech if available.")}
            >
              <Mic className="h-4 w-4" />
            </button>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isVideo ? "Describe the video you want…" : "Describe the edit or image you want…"
              }
              rows={2}
              disabled={generating}
              className="min-h-[2.5rem] flex-1 resize-none bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Suggested prompts */}
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={generating}
                onClick={() => setPrompt(s)}
                className="shrink-0 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] text-white/70 hover:bg-white/10 hover:text-white"
              >
                {s}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* Standard | Premium */}
              <div className="inline-flex rounded-full border border-white/12 bg-white/5 p-0.5 text-[11px] font-semibold">
                {(["standard", "premium"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={generating}
                    onClick={() => setIntelligence(t)}
                    className={cn(
                      "rounded-full px-3 py-1 capitalize transition",
                      intelligence === t ? "bg-white/20 text-white" : "text-white/45",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {/* Auto | Composer */}
              <div className="inline-flex rounded-full border border-white/12 bg-white/5 p-0.5 text-[11px] font-semibold">
                {(["auto", "composer"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    disabled={generating}
                    onClick={() => setWorkspaceMode(w)}
                    className={cn(
                      "rounded-full px-3 py-1 capitalize transition",
                      workspaceMode === w ? "bg-white/20 text-white" : "text-white/45",
                    )}
                  >
                    {w}
                  </button>
                ))}
              </div>
              {isVideo && (
                <div className="inline-flex rounded-full border border-white/12 bg-white/5 p-0.5 text-[11px] font-semibold">
                  {([5, 10] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={generating}
                      onClick={() => setVideoDuration(d)}
                      className={cn(
                        "rounded-full px-3 py-1 transition",
                        videoDuration === d ? "bg-white/20 text-white" : "text-white/45",
                      )}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-[10px] text-white/40"
                title="Credits are calculated on the server from the selected mode."
              >
                <Info className="h-3 w-3" />
                {!isVideo ? `~${imageCost} cr` : "Server quote"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 text-white/60"
                onClick={startNew}
                disabled={generating}
              >
                <RotateCcw className="mr-1 h-3.5 w-3.5" /> New
              </Button>
              <Button
                type="button"
                onClick={() => void runGenerate()}
                disabled={generating}
                className="h-10 rounded-xl px-5 font-semibold text-white shadow-md"
                style={{ backgroundColor: accent }}
              >
                {generating ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-4 w-4" />
                )}
                Generate
              </Button>
            </div>
          </div>
        </div>

        {/* Mode chips */}
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
              !isVideo ? "border-white/20 bg-white/10 text-white" : "border-white/10 text-white/50",
            )}
          >
            <ImageIcon className="h-3.5 w-3.5" /> Image
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
              isVideo ? "border-red-500/40 bg-red-500/15 text-red-200" : "border-white/10 text-white/50",
            )}
          >
            <Video className="h-3.5 w-3.5" /> Video
          </span>
          {isVideo && !videoOk && signedIn && !isAdmin && (
            <Link to="/pricing" className="text-xs font-medium text-[#FF6A1A] underline">
              Upgrade for video generation
            </Link>
          )}
        </div>

        <p className="text-center text-[11px] leading-snug text-white/40">
          Motion2Ai can do mistakes. Please double-check responses.
        </p>

        {showAds && (
          <div className="pt-1">
            <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-white/30">Ads</div>
            <AdsterraResponsiveBanner placement="studio-guest-bottom" />
          </div>
        )}

        {/* Compact inspiration strip */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-white/35">Try these</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {suggestions.slice(0, 4).map((s) => (
              <button
                key={`insp-${s}`}
                type="button"
                onClick={() => setPrompt(s)}
                className="min-w-[140px] shrink-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-[11px] text-white/70 hover:bg-white/[0.08]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {isGuest && (
          <p className="text-center text-xs text-white/40">
            Already have an account?{" "}
            <Link
              to="/auth"
              search={{ mode: "signin", redirect: "/editor" }}
              className="font-semibold text-[#FF6A1A] hover:underline"
            >
              Sign in
            </Link>
          </p>
        )}

        {/* Primary nav reminder — Pricing + Profile remain existing routes */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-white/40">
          <Link to="/pricing" className="hover:text-white/70">
            Pricing
          </Link>
          <span>·</span>
          <Link to={user ? "/dashboard" : "/auth"} className="hover:text-white/70">
            Profile
          </Link>
          <span>·</span>
          <Link to="/support" className="hover:text-white/70">
            Support
          </Link>
        </div>
      </main>
    </div>
  );
}
