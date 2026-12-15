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
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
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

const IMAGE_SUGGESTIONS = [
  "Cinematic portrait lighting",
  "Clean product shot, soft shadow",
  "Remove background cleanly",
  "Enhance skin detail naturally",
];

const VIDEO_SUGGESTIONS = [
  "Gentle camera push-in",
  "Slow cinematic pan",
  "Soft parallax depth",
  "Natural product spin",
];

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
    url: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=400&fit=crop&crop=faces&q=80",
    info: "Portrait detail sample",
  },
  {
    id: "3",
    kind: "video" as const,
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    info: "Motion sample (5s)",
  },
  {
    id: "4",
    kind: "video" as const,
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    info: "Dynamic scene sample",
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
  const [recentEdits, setRecentEdits] = useState<
    { id: string; type: string; output_url: string | null }[]
  >([]);
  const runIdRef = useRef(0);

  const accent = studioAccent(mode);
  const isVideo = mode === "video";
  const isAdmin = isAdminEmail(profile?.email);
  const isGuest = !user;
  const signedIn = !!user && !!profile;
  const suggestions = isVideo ? VIDEO_SUGGESTIONS : IMAGE_SUGGESTIONS;
  const hasPremium = isAdmin || planHasPremiumAccess(profile?.plan as PlanId);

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

  useEffect(() => {
    if (!user?.id) {
      setRecentEdits([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from("generations")
        .select("id, type, output_url, status")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .not("output_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(8);
      if (!cancelled && data) {
        setRecentEdits(
          data
            .filter((r) => !!r.output_url)
            .map((r) => ({
              id: r.id as string,
              type: (r.type as string) || "image",
              output_url: (r.output_url as string) || null,
            })),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, messages]);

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

  const requestUpload = () => {
    if (isGuest) {
      goAuth();
      return;
    }
    fileRef.current?.click();
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isGuest) {
      goAuth();
      return;
    }
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (isVideo) {
      if (!isImg && !isVid) {
        toast.error("Upload an image or a video for Video mode.");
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
    if (isGuest) {
      goAuth({ prompt: text });
      return;
    }
    if (!text && !inputFile && !inputPreview) {
      toast.error("Add a prompt or upload media first.");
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
      const msg =
        err instanceof Error ? err.message : "Generation failed. Credits were not charged.";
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
    <div className="flex min-h-[100dvh] flex-col bg-[#0E0C0A] text-[#F5F1EC]" data-studio-mode={mode}>
      <Header />

      <div className="sticky top-14 z-30 border-b border-white/10 bg-black/50 px-3 py-2.5 backdrop-blur-2xl sm:top-16">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white">
              AI Studio{" "}
              <span className="font-medium text-white/50">· {isVideo ? "Video" : "Image"}</span>
            </p>
            {signedIn && (
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-white/45">
                <span className="tabular-nums">
                  {isAdmin ? "∞" : profile?.credits ?? 0} credits
                </span>
                <span className="rounded-full border border-white/15 px-2 py-0.5 capitalize text-white/60">
                  {(profile?.plan as string) || "free"}
                </span>
                {!hasPremium && (
                  <Link
                    to="/pricing"
                    className="rounded-full bg-[#FF6A1A]/90 px-2 py-0.5 font-semibold text-white"
                  >
                    Upgrade
                  </Link>
                )}
              </div>
            )}
          </div>
          <StudioModeSwitch mode={mode} onChange={onModeChange} />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-28 sm:px-4">
        {/* content continues in restored file - TEMP simplified shell to unblock production */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-sm text-white/70">Studio is recovering. Please refresh in a moment.</p>
          <Link to="/pricing" className="mt-3 inline-block text-sm text-[#FF6A1A]">View pricing</Link>
        </div>
      </main>
    </div>
  );
}
