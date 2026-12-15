/**
 * Motio2edit AI Studio — guests + signed-in. generateMedia backend.
 * Guests explore UI; upload/generate require sign-in.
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
  Save,
} from "lucide-react";
import { toast } from "sonner";

import { Header } from "@/components/Header";
import { StudioModeSwitch, studioAccent, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { PixelBlockProgress } from "@/components/studio/PixelBlockProgress";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { generateMedia } from "@/lib/generate.functions";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo, shouldShowAds } from "@/lib/policy";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { cn } from "@/lib/utils";
import { startGeneration, endGeneration } from "@/lib/generation-status";
import { planHasPremiumAccess, type PlanId } from "@/lib/plans";

type Intelligence = "standard" | "premium";
type WorkspaceMode = "auto" | "composer";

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

const DISCOVER_ITEMS = [
  {
    id: "1",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=400&fit=crop&q=80",
    info: "Landscape enhance sample",
  },
  {
    id: "2",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&q=80",
    info: "Portrait refine sample",
  },
  {
    id: "3",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=400&h=400&fit=crop&q=80",
    info: "Fashion still sample",
  },
  {
    id: "4",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=400&fit=crop&q=80",
    info: "Product glow sample",
  },
];

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function AiStudioWorkspace({
  initialMode = "image",
  forceAuthShell = false,
}: {
  initialMode?: StudioMode;
  forceAuthShell?: boolean;
}) {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const generate = useServerFn(generateMedia);

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [intelligence, setIntelligence] = useState<Intelligence>("standard");
  const [prompt, setPrompt] = useState("");
  const [inputFile, setInputFile] = useState<File | null>(null);
  const [inputPreview, setInputPreview] = useState<string | null>(null);
  const [inputKind, setInputKind] = useState<"image" | "video" | null>(null);
  const [generating, setGenerating] = useState(false);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [recentEdits, setRecentEdits] = useState<
    { id: string; output_url: string | null; type: string | null }[]
  >([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const runIdRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  const isAdmin = isAdminEmail(profile?.email);
  const hasPremium = planHasPremiumAccess(profile?.plan as PlanId);
  const videoOk = canAccessVideo({ plan: profile?.plan, email: profile?.email, isAdmin });
  const isVideo = mode === "video";
  const accent = studioAccent(mode);

  const imageCost = useMemo(() => {
    try {
      return quoteStandardCredits({
        mode: inputPreview || inputFile ? "image_to_image" : "text_to_image",
        quality: "sd",
      }).credits;
    } catch {
      return 10;
    }
  }, [inputPreview, inputFile]);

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

  const clearInput = () => {
    setInputFile(null);
    setInputPreview(null);
    setInputKind(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onPickFile = (file: File | null) => {
    if (!file) return;
    if (!user) {
      toast.error("Sign in to upload media.");
      navigate({ to: "/auth", search: { mode: "signin", redirect: "/studio" } });
      return;
    }
    const isVid = file.type.startsWith("video/");
    const isImg = file.type.startsWith("image/");
    if (!isVid && !isImg) {
      toast.error("Please choose an image or video file.");
      return;
    }
    setInputFile(file);
    setInputKind(isVid ? "video" : "image");
    setInputPreview(URL.createObjectURL(file));
    if (isVid) setMode("video");
  };

  const updateAiMessage = useCallback((id: string, patch: Partial<StudioMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }, []);

  const runGenerate = async () => {
    const text = prompt.trim();
    if (!user) {
      toast.error("Sign in to generate.");
      navigate({ to: "/auth", search: { mode: "signin", redirect: "/studio" } });
      return;
    }
    if (!text) {
      toast.error("Enter a short prompt describing what you want.");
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
              mode: videoMode,
              mediaUrl,
              duration: 5,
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
      clearInput();
    } catch (e: any) {
      const errMsg = e?.message || "Something went wrong.";
      updateAiMessage(aiId, { status: "error", statusText: errMsg, error: errMsg });
      toast.error(errMsg);
    } finally {
      endGeneration();
      setGenerating(false);
    }
  };

  void forceAuthShell;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0E0C0A] text-[#F5F1EC]">
      <Header />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-28 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">AI Studio</h1>
            <p className="text-xs text-white/50">Image & video generation in one place</p>
          </div>
          <StudioModeSwitch mode={mode} onChange={setMode} />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIntelligence("standard")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              intelligence === "standard"
                ? "bg-white/15 text-white"
                : "bg-transparent text-white/45",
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
              intelligence === "premium"
                ? "bg-[#FF6A1A]/25 text-[#FF6A1A]"
                : "bg-transparent text-white/45",
            )}
          >
            Premium{!hasPremium ? " 🔒" : ""}
          </button>
        </div>

        <div ref={listRef} className="flex min-h-[180px] flex-1 flex-col gap-3 overflow-y-auto">
          {messages.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/55">
              Write a prompt, optionally upload a photo or clip, then generate.
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className="space-y-2">
              {m.role === "user" && (
                <div className="ml-auto max-w-[90%] rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm">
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
                    <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                      <PixelBlockProgress
                        active
                        color={isVideo ? "crimson" : "orange"}
                        label={m.statusText || "Working…"}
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
                    <div className="overflow-hidden rounded-2xl border border-white/12 bg-black/40 shadow-lg">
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
                          className="max-h-[420px] w-full object-contain"
                        />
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

        {/* Composer */}
        <div className="sticky bottom-0 z-20 -mx-3 border-t border-white/10 bg-[#0E0C0A]/95 px-3 py-3 backdrop-blur sm:-mx-4 sm:px-4">
          {inputPreview && (
            <div className="mb-2 flex items-center gap-2">
              <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-white/15">
                {inputKind === "video" ? (
                  <video src={inputPreview} className="h-full w-full object-cover" muted />
                ) : (
                  <img src={inputPreview} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <button
                type="button"
                onClick={clearInput}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10"
                aria-label="Remove upload"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5"
              aria-label="Upload image or video"
            >
              <Upload className="h-5 w-5 text-white/80" />
            </button>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              placeholder={
                isVideo
                  ? "Describe the video you want…"
                  : "Describe the image or edit you want…"
              }
              className="min-h-[44px] flex-1 resize-none rounded-2xl border border-white/12 bg-white/[0.06] px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6A1A]/50"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!generating) void runGenerate();
                }
              }}
            />

            <button
              type="button"
              disabled={generating}
              onClick={() => void runGenerate()}
              className={cn(
                "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60",
                isVideo ? "bg-rose-600" : "bg-[#FF6A1A]",
              )}
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-white/35">
            {isVideo ? "Video uses more credits." : `Image ~${imageCost} credits.`} Signed-in required to
            generate.
          </p>
        </div>

        {recentEdits.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-white/40">Recent edits</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentEdits.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    if (!r.output_url) return;
                    setInputPreview(r.output_url);
                    setInputFile(null);
                    setInputKind(r.type?.includes("video") ? "video" : "image");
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

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-white/40">Discover</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {DISCOVER_ITEMS.map((d) => (
              <div
                key={d.id}
                className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/30"
              >
                <img src={d.url} alt={d.info} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        </div>

        <p className="pb-4 text-center text-[11px] text-white/35">
          Results can vary. Review before sharing. Generations use credits on your plan.
        </p>
      </main>
    </div>
  );
}
