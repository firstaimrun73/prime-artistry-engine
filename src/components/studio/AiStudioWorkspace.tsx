/**
 * Motio2edit AI Studio — one workspace for guests and signed-in users.
 * Backend (generateMedia, credits, plans, auth) is untouched; this file only
 * changes the prompt/composer UX and the request fields it sends.
 *
 * Layout (top → bottom, all in normal flow, nothing sticky/fixed):
 *   Header · Image|Video · [Standard][Premium][Auto ⌄ drawer] · chat ·
 *   prompt bar · Discover (12) · footer
 * The prompt bar sits ABOVE Discover, so growing the textarea pushes Discover
 * down smoothly and the on-screen keyboard never covers the bar or Generate.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { StudioModeSwitch, studioAccent, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { useAuth } from "@/lib/auth";
import { generateMedia } from "@/lib/generate.functions";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo, shouldShowAds } from "@/lib/policy";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { startGeneration, endGeneration } from "@/lib/generation-status";
import { ComposerControls } from "./composer/ComposerControls";
import { DiscoverGrid, type DiscoverItem } from "./composer/DiscoverGrid";
import PromptBar from "./composer/PromptBar";
import { StudioChat, type StudioMessage } from "./composer/StudioChat";
import { useVoiceInput } from "./composer/useVoiceInput";
import {
  CUSTOM_ASPECT,
  DEFAULT_SETTINGS,
  hasPremiumAccess,
  isCustomized,
  parseCustomAspect,
  type ComposerSettings,
  type Intelligence,
} from "./composer/studioOptions";

const IMAGE_SUGGESTIONS = [
  "Make this cinematic with dramatic lighting",
  "Remove the background cleanly",
  "Enhance portrait detail and skin tones",
  "Convert to a clean product shot",
];
const VIDEO_SUGGESTIONS = [
  "Gentle camera push-in, natural motion",
  "Cinematic slow pan with soft light",
  "Product spin, studio lighting",
  "Subtle parallax depth from this image",
];

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// One toast id per kind → a repeated message replaces itself instead of stacking.
const T = { validation: "studio-validation", upload: "studio-upload", voice: "studio-voice" } as const;

export function AiStudioWorkspace({
  initialMode = "image",
  forceAuthShell = false,
  /** Pass the same 12 Discover items your page already uses. */
  discoverItems = [],
}: {
  initialMode?: StudioMode;
  forceAuthShell?: boolean;
  discoverItems?: DiscoverItem[];
}) {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const generate = useServerFn(generateMedia);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);
  const blobUrls = useRef<Set<string>>(new Set());

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [intelligence, setIntelligence] = useState<Intelligence>("standard");
  const [settings, setSettings] = useState<ComposerSettings>(DEFAULT_SETTINGS);
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [inputPreview, setInputPreview] = useState<string | null>(null);
  const [inputFile, setInputFile] = useState<File | null>(null);
  const [inputKind, setInputKind] = useState<"image" | "video" | null>(null);
  const [generating, setGenerating] = useState(false);

  const accent = studioAccent(mode);
  const isVideo = mode === "video";
  const isAdmin = isAdminEmail(profile?.email);
  const isGuest = !user;
  const signedIn = !!user && !!profile;
  const videoOk = canAccessVideo({ plan: profile?.plan, email: profile?.email, isAdmin });
  const premiumOk = hasPremiumAccess(profile?.plan, isAdmin);
  const showAds =
    !loading && shouldShowAds({ plan: profile?.plan, email: profile?.email, isAdmin, isGuest: !user });
  const customized = isCustomized(settings, isVideo);

  const patchSettings = useCallback((patch: Partial<ComposerSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const imageCost = useMemo(() => {
    const hasImage = !!inputPreview || !!inputFile;
    return quoteStandardCredits({
      mode: hasImage ? "image_to_image" : "text_to_image",
      imageQuality: settings.imageQuality,
    }).credits;
  }, [inputPreview, inputFile, settings.imageQuality]);

  const msgCount = messages.length;
  useEffect(() => {
    if (msgCount > 0) chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msgCount]);

  useEffect(() => {
    const urls = blobUrls.current;
    return () => {
      runIdRef.current++;
      urls.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          /* ignore */
        }
      });
      urls.clear();
    };
  }, []);

  const goAuth = useCallback(
    (opts?: { prompt?: string }) => {
      try {
        sessionStorage.setItem("motio2edit-mode", mode);
        const p = (opts?.prompt ?? prompt).trim();
        if (p) sessionStorage.setItem("motio2edit-preset", JSON.stringify({ prompt: p, mode }));
      } catch {
        /* ignore */
      }
      void navigate({ to: "/auth", search: { redirect: "/editor", mode: "signin" as const } });
    },
    [mode, prompt, navigate],
  );

  const goPricing = useCallback(() => void navigate({ to: "/pricing" }), [navigate]);

  const voice = useVoiceInput({
    onTranscript: (text) => setPrompt((p) => (p.trim() ? `${p.trimEnd()} ${text}` : text)),
    onError: (m) => toast.error(m, { id: T.voice }),
  });
  const onMic = () => (isGuest ? goAuth() : voice.toggle());

  const clearInput = () => {
    setInputPreview(null);
    setInputFile(null);
    setInputKind(null);
    if (fileRef.current) fileRef.current.value = "";
  };
  const requestUpload = () => (isGuest ? goAuth() : fileRef.current?.click());

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isGuest) return goAuth();
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (isVideo ? !isImg && !isVid : !isImg) {
      toast.error(isVideo ? "Upload an image or a video for Video mode." : "Image Studio accepts images only.", { id: T.upload });
      return;
    }
    if (file.size > 80 * 1024 * 1024) {
      toast.error("File is too large (max 80 MB).", { id: T.upload });
      return;
    }
    const url = URL.createObjectURL(file);
    blobUrls.current.add(url);
    setInputPreview(url);
    setInputFile(file);
    setInputKind(isVid ? "video" : "image");
  };

  const updateAiMessage = (id: string, patch: Partial<StudioMessage>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const runGenerate = async () => {
    const text = prompt.trim();
    if (isGuest) return goAuth({ prompt: text });
    const warn = (m: string) => toast.error(m, { id: T.validation });
    if (!text && !inputFile && !inputPreview) return warn("Add a prompt or upload media first.");
    if (!text) return warn("Enter a short prompt describing what you want.");
    if (!profile) return warn("Still loading your account… try again in a moment.");
    if (isVideo && !videoOk && !isAdmin) return warn("Video generation requires a paid plan.");

    let imageAspectRatio = settings.imageAspect;
    if (!isVideo && settings.imageAspect === CUSTOM_ASPECT) {
      if (!premiumOk) return warn("Custom aspect ratio is a Premium feature.");
      const c = parseCustomAspect(settings.customW, settings.customH);
      if (!c.ok) return warn(c.error);
      imageAspectRatio = c.aspect;
    }
    if (!isVideo && !isAdmin && (profile.credits ?? 0) < imageCost) {
      return warn(`Not enough credits. This costs about ${imageCost} credits.`);
    }

    const runId = ++runIdRef.current;
    setGenerating(true);
    const aiId = uid();
    setMessages((prev) => [
      ...prev,
      { id: uid(), role: "user", prompt: text, mediaPreview: inputPreview, mediaKind: inputKind },
      {
        id: aiId,
        role: "ai",
        prompt: text,
        status: "preparing",
        statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
      },
    ]);
    setPrompt("");
    startGeneration(isVideo ? "video" : "image", "/studio");

    try {
      updateAiMessage(aiId, { status: "submitting", statusText: "Preparing your creative edit…" });
      let mediaUrl: string | undefined;
      if (inputFile) {
        mediaUrl = await uploadToStorageUtil(inputFile, profile.id);
        if (!mediaUrl?.startsWith("https://")) throw new Error("Upload failed. Please re-upload and try again.");
      } else if (inputPreview?.startsWith("https://")) {
        mediaUrl = inputPreview;
      }
      if (runId !== runIdRef.current) return;

      updateAiMessage(aiId, {
        status: "generating",
        statusText: isVideo ? "Generating your video…" : "Generating your result…",
      });

      const studioTier = intelligence === "premium" ? ("pro" as const) : ("standard" as const);
      const workspaceMode = customized ? ("composer" as const) : ("auto" as const);

      let videoMode: "text" | "image" | "video" = "text";
      if (isVideo) {
        if (inputKind === "video") videoMode = "video";
        else if (inputKind === "image" || mediaUrl) videoMode = "image";
      }

      const res = await generate({
        data: isVideo
          ? {
              type: "video" as const,
              prompt: text,
              imageUrl: mediaUrl ?? null,
              videoMode,
              videoProductMode: intelligence,
              videoDuration: settings.videoDuration,
              videoResolution: intelligence === "premium" ? "720p" : "480p",
              videoAspect: settings.videoAspect,
              videoGenerateAudio: false,
              workspaceMode,
            }
          : {
              type: "image" as const,
              prompt: text,
              imageUrl: mediaUrl ?? null,
              aspectRatio: imageAspectRatio,
              imageQuality: settings.imageQuality,
              studioTier,
              workspaceMode,
              keepWatermark: (profile.plan === "free" || !profile.plan) && !isAdmin ? true : false,
            },
      });
      if (runId !== runIdRef.current) return;

      const url = (res as { outputUrl?: string })?.outputUrl || (res as { url?: string })?.url || null;
      if (!url) throw new Error("No result returned. Try again.");
      updateAiMessage(aiId, {
        status: "completed",
        statusText: "Completed",
        resultUrl: url,
        resultKind: isVideo ? "video" : "image",
      });
      await refreshProfile?.();
    } catch (err) {
      if (runId !== runIdRef.current) return;
      const msg = err instanceof Error ? err.message : "Generation failed. Credits were not charged.";
      updateAiMessage(aiId, { status: "error", statusText: "Something went wrong", error: msg });
    } finally {
      if (runId === runIdRef.current) {
        setGenerating(false);
        endGeneration();
      }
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
    if (generating) return void toast.message("Wait for the current generation to finish.", { id: T.validation });
    setMode(next);
    clearInput();
  };

  const onIntelligence = (t: Intelligence) => {
    setIntelligence(t);
    if (t === "standard" && settings.imageAspect === CUSTOM_ASPECT) patchSettings({ imageAspect: DEFAULT_SETTINGS.imageAspect });
  };

  const onSettingsChange = (patch: Partial<ComposerSettings>) => {
    patchSettings(patch);
    if (patch.imageAspect === CUSTOM_ASPECT && intelligence !== "premium") setIntelligence("premium");
  };

  const focusPrompt = (text: string) => {
    setPrompt(text);
    const el = textareaRef.current;
    if (el) {
      el.focus({ preventScroll: true });
      requestAnimationFrame(() => el.setSelectionRange(text.length, text.length));
    }
  };

  if (loading && forceAuthShell) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: accent }} />
        <p className="text-sm text-foreground/50">Opening Studio…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-foreground" data-studio-mode={mode}>
      <Header />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-4">
        <StudioModeSwitch mode={mode} onChange={onModeChange} />

        <ComposerControls
          isVideo={isVideo}
          accent={accent}
          intelligence={intelligence}
          onIntelligence={onIntelligence}
          premiumOk={premiumOk}
          onLocked={goPricing}
          settings={settings}
          onChange={onSettingsChange}
          customized={customized}
          costLabel={isVideo ? "Cost shown by server" : `~${imageCost} credits`}
          disabled={generating}
        />

        <StudioChat
          messages={messages}
          accent={accent}
          isGuest={isGuest}
          endRef={chatEndRef}
          onContinue={(m) => {
            setInputPreview(m.resultUrl!);
            setInputFile(null);
            setInputKind(m.resultKind === "video" ? "video" : "image");
          }}
          onReusePrompt={focusPrompt}
        />

        {inputPreview && inputKind && (
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10">
              {inputKind === "video" ? (
                <video src={inputPreview} className="h-full w-full object-cover" muted playsInline />
              ) : (
                <img src={inputPreview} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="min-w-0 flex-1 text-xs text-foreground/60">Reference ready</div>
            <button
              type="button"
              onClick={clearInput}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-foreground/80"
            >
              Remove
            </button>
          </div>
        )}

        <PromptBar
          textareaRef={textareaRef}
          value={prompt}
          onChange={setPrompt}
          onSubmit={() => void runGenerate()}
          busy={generating}
          isVideo={isVideo}
          listening={voice.listening}
          onUploadClick={requestUpload}
          onMicClick={onMic}
        />
        <input ref={fileRef} type="file" accept={isVideo ? "image/*,video/*" : "image/*"} className="hidden" onChange={onFile} />

        {isVideo && !videoOk && signedIn && !isAdmin && (
          <p className="text-center text-xs">
            <Link to="/pricing" className="font-medium underline" style={{ color: accent }}>
              Upgrade for video generation
            </Link>
          </p>
        )}

        <DiscoverGrid items={discoverItems} onPick={(t) => t.prompt && focusPrompt(t.prompt)} />

        {messages.length > 0 && (
          <button type="button" onClick={startNew} disabled={generating} className="self-center text-xs text-foreground/50 hover:text-foreground disabled:opacity-50">
            Start a new session
          </button>
        )}

        <p className="text-center text-[11px] leading-snug text-foreground/40">
          Motion2Ai can do mistakes. Please double-check responses.
        </p>

        {showAds && (
          <div>
            <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-foreground/30">Ads</div>
            <AdsterraResponsiveBanner placement="studio-guest-bottom" />
          </div>
        )}

        {isGuest && (
          <p className="text-center text-xs text-foreground/40">
            Already have an account?{" "}
            <button type="button" className="font-semibold hover:underline" style={{ color: accent }} onClick={() => goAuth()}>
              Sign in
            </button>
          </p>
        )}

        <nav className="flex flex-wrap items-center justify-center gap-3 text-xs text-foreground/40" aria-label="Studio links">
          <Link to="/pricing" className="hover:text-foreground/70">Pricing</Link>
          <span aria-hidden>·</span>
          <Link to={user ? "/dashboard" : "/auth"} className="hover:text-foreground/70">Profile</Link>
          <span aria-hidden>·</span>
          <Link to="/support" className="hover:text-foreground/70">Support</Link>
        </nav>
      </main>
    </div>
  );
}
