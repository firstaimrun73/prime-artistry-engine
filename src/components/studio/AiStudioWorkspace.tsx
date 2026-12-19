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

/** Fallback Discover tiles when route does not pass items */
const DEFAULT_DISCOVER: DiscoverItem[] = [
  { id: "d1", title: "Cinematic", prompt: "Make this cinematic with dramatic lighting", imageUrl: "https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=400&q=80" },
  { id: "d2", title: "Portrait", prompt: "Enhance portrait detail and skin tones", imageUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80" },
  { id: "d3", title: "Product", prompt: "Convert to a clean product shot", imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80" },
  { id: "d4", title: "BG remove", prompt: "Remove the background cleanly", imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=400&q=80" },
  { id: "d5", title: "Push-in", prompt: "Gentle camera push-in, natural motion", imageUrl: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=400&q=80" },
  { id: "d6", title: "Slow pan", prompt: "Cinematic slow pan with soft light", imageUrl: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=400&q=80" },
];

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
    const input = e.currentTarget;
    const incoming = Array.from(input.files ?? []); // copy FIRST
    input.value = ""; // then reset
    if (incoming.length === 0) return;

    const revoke = (u: string) => {
      if (!u.startsWith("blob:")) return;
      try {
        URL.revokeObjectURL(u);
        blobUrls.current.delete(u);
      } catch {
        /* ignore */
      }
    };
    const looksImage = (f: File) =>
      f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name);
    const looksVideo = (f: File) =>
      f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name);

    let next = [...refs];
    for (const file of incoming) {
      const isImg = looksImage(file);
      const isVid = !isImg && looksVideo(file);
      if (file.size > 80 * 1024 * 1024) {
        toast.error("File is too large (max 80 MB).", { id: T.upload });
        continue;
      }
      if (isVideo) {
        if (!isImg && !isVid) {
          toast.error("Upload an image or a video for Video mode.", { id: T.upload });
          continue;
        }
        next.forEach((r) => revoke(r.preview));
        const url = URL.createObjectURL(file);
        blobUrls.current.add(url);
        next = [{ id: uid(), preview: url, kind: isVid ? "video" : "image", file }];
        break;
      }
      if (!isImg) {
        toast.error("Image Studio accepts images only.", { id: T.upload });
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
    setRefs(next);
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
          endRef={chatEndRef}
          onContinue={(m) => {
            if (!m.resultUrl) return;
            const kind = m.resultKind === "video" ? "video" : "image";
            setRefs([{ id: uid(), preview: m.resultUrl, kind, remoteUrl: m.resultUrl }]);
          }}
          onReusePrompt={focusPrompt}
        />

        {/* Reference strip — always visible when files are selected */}
        {refs.length > 0 && (
          <div
            className="rounded-2xl border border-[#FF6A1A]/35 bg-[#FF6A1A]/10 p-2.5"
            data-refs-strip="1"
          >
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
                    <img src={r.preview} alt="Reference" className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeRef(r.id)}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-xs font-bold text-white"
                    aria-label="Remove reference"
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
                  <span className="text-lg leading-none">+</span>
                  Add
                </button>
              )}
            </div>
          </div>
        )}

        <PromptBar
          textareaRef={textareaRef}
          value={prompt}
          onChange={(v) => {
            setPrompt(v);
          }}
          onSubmit={() => void runGenerate()}
          busy={generating}
          isVideo={isVideo}
          listening={voice.listening}
          onUploadClick={requestUpload}
          onMicClick={onMic}
          onFocusChange={setPromptFocused}
        />
        <input ref={fileRef} type="file" accept={isVideo ? "image/*,video/*" : "image/*"} multiple={!isVideo} className="hidden" onChange={onFile} />

        {isVideo && !videoOk && signedIn && !isAdmin && (
          <p className="text-center text-xs">
            <Link to="/pricing" className="font-medium underline" style={{ color: accent }}>
              Upgrade for video generation
            </Link>
          </p>
        )}

        <DiscoverGrid items={discoverList} hidden={hideDiscover} onPick={(t) => t.prompt && focusPrompt(t.prompt)} />

        {messages.length > 0 && (
          <button type="button" onClick={startNew} disabled={generating} className="self-center text-xs text-foreground/50 hover:text-foreground disabled:opacity-50">
            Start a new session
          </button>
        )}

        {showAds && (
          <div className="min-h-[70px] md:min-h-[110px]" data-ad-slot="studio-bottom">
            <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-foreground/30">Ads</div>
            <AdsterraResponsiveBanner placement="studio-guest-bottom" />
          </div>
        )}

        <p className="text-center text-[11px] leading-snug text-foreground/40">
          Motion2Ai can do mistakes. Please double-check responses.
        </p>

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
