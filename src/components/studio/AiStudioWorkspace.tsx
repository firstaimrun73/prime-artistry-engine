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
import { getDiscoverImageSamples } from "@/lib/discover-r2-samples";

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

/** Local reference media (image edit / i2v / v2v). Max 6 images; video mode uses 1 media. */
type RefItem = {
  id: string;
  preview: string;
  kind: "image" | "video";
  file?: File;
  /** Already-hosted https URL (e.g. continue-from-result) */
  remoteUrl?: string;
};
const MAX_IMAGE_REFS = 6;

/** Fallback Discover tiles from live R2 samples (local /demo/discover/* paths 404). */
const DEFAULT_DISCOVER: DiscoverItem[] = getDiscoverImageSamples()
  .slice(0, 12)
  .map((s) => ({
    id: s.id,
    title: s.title,
    prompt: s.prompt ?? s.title,
    imageUrl: s.url,
  }));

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
  const [promptFocused, setPromptFocused] = useState(false);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [refs, setRefs] = useState<RefItem[]>([]);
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
  // Hide Discover carousel while user is editing the prompt or has refs
  const hideDiscover = promptFocused || prompt.trim().length > 0 || refs.length > 0 || messages.length > 0;

  const patchSettings = useCallback((patch: Partial<ComposerSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const imageCost = useMemo(() => {
    const hasImage = refs.some((r) => r.kind === "image");
    return quoteStandardCredits({
      mode: hasImage ? "image_to_image" : "text_to_image",
      imageQuality: settings.imageQuality,
    }).credits;
  }, [refs, settings.imageQuality]);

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
    setRefs((prev) => {
      prev.forEach((r) => {
        if (r.preview.startsWith("blob:")) {
          try {
            URL.revokeObjectURL(r.preview);
            blobUrls.current.delete(r.preview);
          } catch {
            /* ignore */
          }
        }
      });
      return [];
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeRef = (id: string) => {
    setRefs((prev) => {
      const hit = prev.find((r) => r.id === id);
      if (hit?.preview.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(hit.preview);
          blobUrls.current.delete(hit.preview);
        } catch {
          /* ignore */
        }
      }
      return prev.filter((r) => r.id !== id);
    });
  };

  const requestUpload = () => fileRef.current?.click();

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = "";

    if (!incoming.length) return;
    setRefs((prev) => {
      let next = [...prev];
      for (const file of incoming) {
        const isImg = file.type.startsWith("image/");
        const isVid = file.type.startsWith("video/");
        if (isVideo) {
          if (!isImg && !isVid) {
            toast.error("Upload an image or a video for Video mode.", { id: T.upload });
            continue;
          }
          if (file.size > 80 * 1024 * 1024) {
            toast.error("File is too large (max 80 MB).", { id: T.upload });
            continue;
          }
          next.forEach((r) => {
            if (r.preview.startsWith("blob:")) {
              try {
                URL.revokeObjectURL(r.preview);
                blobUrls.current.delete(r.preview);
              } catch {
                /* ignore */
              }
            }
          });
          const url = URL.createObjectURL(file);
          blobUrls.current.add(url);
          next = [{ id: uid(), preview: url, kind: isVid ? "video" : "image", file }];
          break;
        } else {
          if (!isImg) {
            toast.error("Image Studio accepts images only.", { id: T.upload });
            continue;
          }
          if (file.size > 80 * 1024 * 1024) {
            toast.error("File is too large (max 80 MB).", { id: T.upload });
            continue;
          }
          if (next.length >= MAX_IMAGE_REFS) {
            toast.error(`Up to ${MAX_IMAGE_REFS} reference images.`, { id: T.upload });
            break;
          }
          const url = URL.createObjectURL(file);
          blobUrls.current.add(url);
          next.push({ id: uid(), preview: url, kind: "image", file });
        }
      }
      return next;
    });
  };

  const updateAiMessage = (id: string, patch: Partial<StudioMessage>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const runGenerate = async () => {
    const text = prompt.trim();
    if (isGuest) return goAuth({ prompt: text });
    const warn = (m: string) => toast.error(m, { id: T.validation });
    if (!text && refs.length === 0) return warn("Add a prompt or upload media first.");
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
      {
        id: uid(),
        role: "user",
        prompt: text,
        mediaPreview: refs[0]?.preview ?? null,
        mediaKind: refs[0]?.kind ?? null,
      },
      {
        id: aiId,
        role: "ai",
        prompt: text,
        status: "preparing",
        statusText: isVideo ? "Understanding your request…" : "Understanding your image…",
        resultKind: isVideo ? "video" : "image",
      },
    ]);
    setPrompt("");
    startGeneration(isVideo ? "video" : "image", "/studio");

    try {
      updateAiMessage(aiId, { status: "submitting", statusText: "Preparing your creative edit…" });
      const uploaded: { url: string; kind: "image" | "video" }[] = [];
      for (const r of refs) {
        if (r.remoteUrl?.startsWith("https://")) {
          uploaded.push({ url: r.remoteUrl, kind: r.kind });
          continue;
        }
        if (r.file) {
          const u = await uploadToStorageUtil(r.file, profile.id);
          if (!u?.startsWith("https://")) throw new Error("Upload failed. Please re-upload and try again.");
          uploaded.push({ url: u, kind: r.kind });
        } else if (r.preview.startsWith("https://")) {
          uploaded.push({ url: r.preview, kind: r.kind });
        }
      }
      if (runId !== runIdRef.current) return;

      updateAiMessage(aiId, {
        status: "generating",
        statusText: isVideo ? "Generating your video…" : "Generating your result…",
      });

      const studioTier = intelligence === "premium" ? ("pro" as const) : ("standard" as const);
      const workspaceMode = customized ? ("composer" as const) : ("auto" as const);
      const primary = uploaded[0];
      let videoMode: "text" | "image" | "video" = "text";
      if (isVideo) {
        if (primary?.kind === "video") videoMode = "video";
        else if (primary?.kind === "image") videoMode = "image";
      }
      const imageUrls = uploaded.filter((u) => u.kind === "image").map((u) => u.url);
      const primaryUrl = primary?.url ?? null;

      const res = await generate({
        data: isVideo
          ? {
              type: "video" as const,
              prompt: text,
              imageUrl: primaryUrl,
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
              imageUrl: imageUrls[0] ?? null,
              referenceImageUrls: imageUrls.length > 1 ? imageUrls.slice(1) : null,
              imageUrls: imageUrls.length ? imageUrls : null,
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
      const credits = /INSUFFICIENT_CREDITS|not enough credits|insufficient credit/i.test(msg);
      updateAiMessage(aiId, {
        status: "error",
        statusText: credits ? "Not enough credits" : "Something went wrong",
        error: credits
          ? "INSUFFICIENT_CREDITS: You need more credits for this generation. Credits were not charged."
          : msg,
        resultKind: isVideo ? "video" : "image",
      });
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

  const discoverList = discoverItems.length > 0 ? discoverItems : DEFAULT_DISCOVER;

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
          mode={isVideo ? "video" : "image"}
          endRef={chatEndRef}
          onContinue={(m) => {
            if (!m.resultUrl) return;
            const kind = m.resultKind === "video" ? "video" : "image";
            setRefs([{ id: uid(), preview: m.resultUrl, kind, remoteUrl: m.resultUrl }]);
          }}
          onReusePrompt={focusPrompt}
        />

        {refs.length > 0 && (
          <div className="rounded-2xl border border-[#FF6A1A]/35 bg-[#FF6A1A]/10 p-2.5" data-refs-strip="1">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#FF6A1A]">
                {isVideo
                  ? refs[0]?.kind === "video"
                    ? "Video → video"
                    : "Image → video"
                  : refs.length > 1
                    ? `References · ${refs.length}/${MAX_IMAGE_REFS}`
                    : "Image edit · 1 reference"}
              </p>
              <button
                type="button"
                onClick={clearInput}
                className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-white/80"
              >
                Clear all
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {refs.map((r) => (
                <div
                  key={r.id}
                  className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border-2 border-white/25 bg-black/40 shadow-md"
                >
                  {r.kind === "video" ? (
                    <video src={r.preview} className="h-full w-full object-cover" muted playsInline />
                  ) : (
                    <img src={r.preview} alt="" className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeRef(r.id)}
                    className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-[10px] font-bold text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
              {!isVideo && refs.length < MAX_IMAGE_REFS && (
                <button
                  type="button"
                  onClick={requestUpload}
                  className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-[#FF6A1A]/50 text-[11px] font-semibold text-[#FF6A1A]"
                >
                  +
                </button>
              )}
            </div>
          </div>
        )}

        <PromptBar
          value={prompt}
          onChange={setPrompt}
          onFocus={() => setPromptFocused(true)}
          onBlur={() => setPromptFocused(false)}
          onGenerate={() => void runGenerate()}
          generating={generating}
          onUpload={requestUpload}
          onMic={onMic}
          listening={voice.listening}
          textareaRef={textareaRef}
          accent={accent}
          placeholder={isVideo ? "Describe your video…" : "Describe your image…"}
          suggestions={isVideo ? VIDEO_SUGGESTIONS : IMAGE_SUGGESTIONS}
        />

        <input ref={fileRef} type="file" accept={isVideo ? "image/*,video/*" : "image/*"} multiple={!isVideo} className="hidden" onChange={onFile} />

        {!hideDiscover && (
          <DiscoverGrid
            items={discoverList}
            onPick={(item) => {
              const promptText = item.prompt || item.title;
              focusPrompt(promptText);
              toast.success("Prompt added — edit and press Generate when ready");
              requestAnimationFrame(() => {
                textareaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              });
            }}
          />
        )}

        {messages.length > 0 && (
          <button type="button" onClick={startNew} className="text-center text-xs text-foreground/40 underline-offset-2 hover:underline">
            Start a new session
          </button>
        )}

        {showAds && <AdsterraResponsiveBanner />}

        {!signedIn && !loading && (
          <p className="pb-2 text-center text-xs text-foreground/40">
            <button type="button" className="underline" style={{ color: accent }} onClick={() => goAuth()}>
              Sign in
            </button>
          </p>
        )}
      </main>
    </div>
  );
}
