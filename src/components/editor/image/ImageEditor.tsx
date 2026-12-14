/**
 * Image Editor workspace — independent of Video Editor.
 * UPLOAD → WRITE & SELECT → GENERATE → OUTPUT (compact glass UI)
 * Live shell on main: uses shared editor panels + generateMedia.
 */
import { EditorDisclaimer } from "@/components/EditorDisclaimer";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { generateMedia } from "@/lib/generate.functions";
import { getSmartSuggestions, type AspectRatio } from "@/lib/prompt-suggestions";
import { type ImageQuality } from "@/lib/quality-options";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { isAdminEmail } from "@/lib/admin-config";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { startGeneration, endGeneration } from "@/lib/generation-status";
import { CreditWarningBanner, LOW_CREDIT_TOAST_KEY } from "@/components/CreditWarningBanner";
import { toast } from "sonner";
import { RotateCcw, Image as ImageIcon, Crown } from "lucide-react";
import type { GenState } from "@/lib/editor/editor.types";
import { LOADING_MESSAGES } from "@/lib/editor/editor.constants";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { getEditorStages } from "@/lib/editor/editor.helpers";
import {
  EditorUpload,
  EditorPromptPanel,
  EditorOptionsPanel,
  EditorGenerationControls,
  EditorPreview,
  EditorResult,
} from "@/components/editor";
import type { EditorBootstrap } from "@/components/editor/editor-bootstrap";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import type {
  VideoDuration,
  VideoAspectRatio,
} from "@/lib/video-options";
import type { VideoResolution } from "@/lib/quality-options";

export type ImageEditorProps = {
  bootstrap?: EditorBootstrap;
};

const MAX_IMAGE_MB = 25;

export function ImageEditor({ bootstrap }: ImageEditorProps) {
  const { profile, refreshProfile } = useAuth();
  const generate = useServerFn(generateMedia);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const [prompt, setPrompt] = useState(bootstrap?.initialPrompt ?? "");
  const [inputPreview, setInputPreview] = useState<string | null>(
    bootstrap?.reuseUrl && bootstrap.reuseKind !== "video" ? bootstrap.reuseUrl : null,
  );
  const [inputFile, setInputFile] = useState<File | null>(null);
  const [inputKind, setInputKind] = useState<"image" | null>(
    bootstrap?.reuseUrl && bootstrap.reuseKind !== "video" ? "image" : null,
  );
  const [output, setOutput] = useState<string | null>(null);
  const [state, setState] = useState<GenState>("idle");
  const [downloaded, setDownloaded] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [imageQuality, setImageQuality] = useState<ImageQuality>("hd");
  const [strength, setStrength] = useState(0.7);
  const [keepWatermark, setKeepWatermark] = useState(false);
  const [refImages, setRefImages] = useState<string[]>([]);

  const [videoDuration] = useState<VideoDuration>(5);
  const [videoAspect] = useState<VideoAspectRatio>("16:9");
  const [videoResolution] = useState<VideoResolution>("1080p");
  const setVideoDuration = () => {};
  const setVideoAspect = () => {};
  const setVideoResolution = () => {};

  const [msgIdx, setMsgIdx] = useState(0);
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const runIdRef = useRef(0);

  const isAdmin = isAdminEmail(profile?.email);
  const isFree = (profile?.plan === "free" || !profile?.plan) && !isAdmin;
  const stages = getEditorStages(true);

  useEffect(() => {
    if (bootstrap?.reuseUrl && bootstrap.reuseKind !== "video") {
      toast.success("Loaded from your history — keep editing.");
    }
    if (bootstrap?.initialPrompt) {
      setPrompt(bootstrap.initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const creditsNow = profile?.credits ?? 0;
  const adminNow = isAdminEmail(profile?.email);
  useEffect(() => {
    if (adminNow || !profile) return;
    try {
      if (sessionStorage.getItem(LOW_CREDIT_TOAST_KEY) === "1") return;
      if (creditsNow <= 0) toast.error("No credits left. Upgrade or top up.");
      else if (creditsNow < 30) toast.warning(`Low credits: ${creditsNow} remaining`);
      else return;
      sessionStorage.setItem(LOW_CREDIT_TOAST_KEY, "1");
    } catch {
      /* ignore */
    }
  }, [creditsNow, adminNow, profile]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 280)}px`;
  }, [prompt]);

  useEffect(() => {
    if (state !== "loading") return;
    setMsgIdx(0);
    setStage(1);
    setProgress(12);
    const msg = setInterval(() => setMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length), 1800);
    const stg = setInterval(() => setStage((s) => Math.min(stages.length - 1, s + 1)), 2200);
    const prg = setInterval(() => setProgress((p) => Math.min(92, p + Math.random() * 9)), 650);
    return () => {
      clearInterval(msg);
      clearInterval(stg);
      clearInterval(prg);
    };
  }, [state, stages.length]);

  // CRITICAL: never return null — blank page for signed-in users while profile loads
  if (!profile) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading your Studio…</p>
      </div>
    );
  }

  const hasImage = !!inputPreview || !!inputFile;
  const qualityForQuote = imageQuality === "hd" ? "hd" : "sd";
  const costQuote = quoteStandardCredits({
    mode: hasImage ? "image_to_image" : "text_to_image",
    imageQuality: qualityForQuote,
  });
  const cost = costQuote.credits;
  const noCredits = !isAdmin && profile.credits < cost;
  const loading = state === "loading" || state === "analyzing";
  const suggestions = getSmartSuggestions(prompt);
  const uploadToStorage = (file: File) => uploadToStorageUtil(file, profile?.id ?? "anon");

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    e.target.value = "";

    const first = files[0];
    if (!first.type.startsWith("image")) {
      return toast.error("This workspace accepts images only. Use Video for clips.");
    }
    if (first.size > MAX_IMAGE_MB * 1024 * 1024) {
      return toast.error(
        `File is too large (${(first.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_IMAGE_MB} MB.`,
      );
    }
    setOutput(null);
    setDownloaded(false);
    setState("idle");
    setInputPreview(URL.createObjectURL(first));
    setInputFile(first);
    setInputKind("image");
    toast.success("Photo ready");
  };

  const runGenerate = async () => {
    if (!prompt.trim() && !hasImage) {
      return toast.error("Add a prompt or upload a photo first.");
    }
    if (!prompt.trim()) {
      return toast.error("Enter a short prompt describing what you want.");
    }
    if (noCredits) {
      setState("blocked");
      return toast.error(`Not enough credits. This costs about ${cost} credits.`);
    }

    const runId = ++runIdRef.current;
    setState("analyzing");
    setOutput(null);
    setDownloaded(false);
    await new Promise((r) => setTimeout(r, 900));
    if (runId !== runIdRef.current) return;

    setState("loading");
    toast("Generating your image…");
    startGeneration("image", "/editor");
    const progressTimers = [
      setTimeout(() => {
        if (runId === runIdRef.current) toast("Still working — good results take a moment…");
      }, 25_000),
    ];
    try {
      let mediaUrl: string | undefined;
      if (inputFile) {
        mediaUrl = await uploadToStorage(inputFile);
      } else if (inputPreview?.startsWith("https://")) {
        mediaUrl = inputPreview;
      }

      if (inputFile && mediaUrl && !mediaUrl.startsWith("https://")) {
        throw new Error("Upload failed. Please re-upload and try again.");
      }
      if (runId !== runIdRef.current) return;

      const res = await generate({
        data: {
          prompt: prompt.trim(),
          type: "image",
          imageUrl: mediaUrl ?? null,
          aspectRatio,
          imageQuality: qualityForQuote,
          strength,
          studioTier: "standard",
          keepWatermark: isFree ? true : keepWatermark,
        },
      });

      if (runId !== runIdRef.current) return;
      setProgress(100);
      setStage(stages.length);
      const url =
        (res as { outputUrl?: string })?.outputUrl ||
        (res as { url?: string })?.url ||
        null;
      if (!url) throw new Error("No image returned. Try again.");
      setOutput(url);
      setState("success");
      await refreshProfile();
      toast.success("Image ready");
      endGeneration();
    } catch (err) {
      if (runId !== runIdRef.current) return;
      setState("idle");
      endGeneration();
      toast.error(
        err instanceof Error ? err.message : "Failed. Credits were not charged.",
      );
    } finally {
      progressTimers.forEach(clearTimeout);
    }
  };

  const handleClear = () => {
    runIdRef.current++;
    setPrompt("");
    setInputPreview(null);
    setInputFile(null);
    setInputKind(null);
    setOutput(null);
    setState("idle");
    setDownloaded(false);
    setProgress(0);
    setStage(0);
    setRefImages([]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleDownload = async () => {
    if (!output) return;
    try {
      await triggerBrowserDownload(output, `motio2edit-${Date.now()}.png`);
      setDownloaded(true);
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const handleShare = async () => {
    if (!output) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Made with Motio2edit", url: output });
      } else {
        await navigator.clipboard.writeText(output);
        toast.success("Link copied");
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-3 py-4 sm:px-4 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2 animate-fade-in">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-xl">Image Studio</h1>
          <p className="text-[11px] text-muted-foreground">
            Describe what you want · optional photo · generate
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold tabular-nums">
            {isAdmin ? "∞" : profile.credits} credits
          </span>
          <Button size="sm" variant="ghost" className="h-8" onClick={handleClear}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> New
          </Button>
        </div>
      </div>

      <div className="mt-3">
        <CreditWarningBanner credits={profile.credits} isAdmin={isAdmin} />
      </div>

      {isFree && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Crown className="h-3.5 w-3.5 text-primary" />
            Free plan · watermark on results
          </span>
          <Button asChild size="sm" variant="secondary" className="h-7 text-xs">
            <Link to="/pricing">Upgrade</Link>
          </Button>
        </div>
      )}

      <div className="mt-4 space-y-4 pb-4">
        <EditorUpload
          fileRef={fileRef}
          mediaType="image"
          videoLocked={false}
          loading={loading}
          inputPreview={inputPreview}
          inputKind={inputKind}
          maxImageMb={MAX_IMAGE_MB}
          maxVideoMb={100}
          onFile={onFile}
          gallery={[]}
          activeImage={0}
          maxGalleryImages={1}
          onSwitchImage={() => {}}
          onRemoveImage={() => {
            setInputPreview(null);
            setInputFile(null);
            setInputKind(null);
          }}
        />

        {!hasImage && state === "idle" && !output && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-card/40 px-4 py-6 text-center">
            <ImageIcon className="mb-2 h-8 w-8 text-primary/40" strokeWidth={1.5} />
            <p className="text-sm font-semibold">What will you create today?</p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Type a prompt below, or upload a photo to edit.
            </p>
          </div>
        )}

        <EditorPromptPanel
          mediaType="image"
          loading={loading}
          inputDataUrl={inputPreview}
          prompt={prompt}
          setPrompt={setPrompt}
          taRef={taRef}
          suggestions={suggestions}
          onSelectTool={(tool) => {
            if (tool.prompt.startsWith("__") && tool.prompt.endsWith("__")) return;
            setPrompt(tool.prompt);
          }}
        />

        <EditorOptionsPanel
          mediaType="image"
          loading={loading}
          inputDataUrl={inputPreview}
          aspectRatio={aspectRatio}
          setAspectRatio={setAspectRatio}
          imageQuality={imageQuality}
          setImageQuality={setImageQuality}
          strength={strength}
          setStrength={setStrength}
          canAddRefImages={false}
          refImages={refImages}
          setRefImages={setRefImages}
          userPlan={profile.plan ?? "free"}
          videoDuration={videoDuration}
          setVideoDuration={setVideoDuration as never}
          videoAspect={videoAspect}
          setVideoAspect={setVideoAspect as never}
          videoResolution={videoResolution}
          setVideoResolution={setVideoResolution as never}
          cost={cost}
          isAdmin={isAdmin}
          credits={profile.credits}
          keepWatermark={keepWatermark}
          setKeepWatermark={setKeepWatermark}
          isFree={isFree}
          studioTier="standard"
          compact
        />

        <EditorGenerationControls
          loading={loading}
          onGenerate={runGenerate}
          hideStop
          videoLocked={false}
          noCredits={noCredits}
          showAutoToggle={false}
        />

        <EditorPreview
          state={state}
          loadingMessage={LOADING_MESSAGES[msgIdx]}
          progress={progress}
          stage={stage}
          stages={stages}
          output={output}
          outputIsVideo={false}
          mediaType="image"
          inputPreview={inputPreview}
          inputKind={inputKind}
          isAdmin={isAdmin}
          isFree={isFree}
          keepWatermark={isFree || keepWatermark}
          studioTier="standard"
        />

        <EditorResult
          output={output}
          loading={loading}
          onDownload={handleDownload}
          onRegenerate={runGenerate}
          onEditAgain={() => {
            setState("idle");
            setDownloaded(false);
          }}
          onShare={handleShare}
          onClear={handleClear}
          isFree={isFree}
          downloaded={downloaded}
          hasSourceImage={!!hasImage}
        />

        <EditorDisclaimer />
      </div>
    </div>
  );
}
