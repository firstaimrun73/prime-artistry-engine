/**
 * Creative Studio homepage — Image | Video for guests and signed-in users.
 * Guests explore; Generate requires auth. Real backends via /editor and /studio/video.
 */
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Image as ImageIcon,
  Video,
  Sparkles,
  Mic,
  Plus,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan, canAccessVideo } from "@/lib/policy";
import type { PlanId } from "@/lib/plans";
import { WALKING_MAN_SAMPLES } from "@/lib/samples/walking-man";
import { ResponsiveBanner } from "@/components/ads";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MediaMode = "image" | "video";
type QualityId = "standard" | "premium" | "ultra";
type WorkspaceMode = "auto" | "composer";
type AspectId = "1:1" | "16:9" | "9:16" | "4:3";

const IMAGE_EXAMPLES = [
  "Cinematic portrait, soft natural light",
  "Restore this old faded photo",
  "Product shot, clean white background",
  "Golden hour landscape",
];

const VIDEO_EXAMPLES = [
  "Man walking on a quiet road at dusk",
  "Gentle product camera push-in",
  "Waves on a beach at sunset",
  "Subtle motion on a still photo",
];

const QUALITY_OPTIONS: { id: QualityId; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "premium", label: "Premium" },
  { id: "ultra", label: "Ultra" },
];

const ASPECT_OPTIONS: { id: AspectId; label: string }[] = [
  { id: "1:1", label: "1:1" },
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
  { id: "4:3", label: "4:3" },
];

function authSearch(redirect: string, extra?: Record<string, string>) {
  return { mode: "signin" as const, redirect, ...extra };
}

export function CreativeStudioHome() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const signedIn = !!user;
  const admin = isAdminEmail(profile?.email);
  const planId = (profile?.plan ?? "free") as PlanId;
  const paid = signedIn && (admin || isPaidPlan(planId));
  const videoOk =
    signedIn &&
    canAccessVideo({ plan: planId, email: profile?.email, isAdmin: admin });

  const [mode, setMode] = useState<MediaMode>("image");
  const [prompt, setPrompt] = useState("");
  const [quality, setQuality] = useState<QualityId>("standard");
  const [workspace, setWorkspace] = useState<WorkspaceMode>("auto");
  const [aspect, setAspect] = useState<AspectId>("1:1");
  const [generating, setGenerating] = useState(false);

  const examples = mode === "image" ? IMAGE_EXAMPLES : VIDEO_EXAMPLES;
  const collage = useMemo(() => WALKING_MAN_SAMPLES.slice(0, 4), []);

  const placeholder =
    mode === "image"
      ? workspace === "auto"
        ? "Describe an image or edit…"
        : "Write your exact prompt…"
      : "Describe a video or motion…";

  const onGenerate = useCallback(() => {
    const trimmed = prompt.trim();
    if (generating) return;

    if (mode === "image") {
      const restoreLike =
        /\b(restore|restoration|scratches?|faded|old photo|old photograph|repair)\b/i.test(
          trimmed,
        );
      if (restoreLike) {
        if (!signedIn) {
          navigate({ to: "/auth", search: authSearch("/studio/image/auto-edit") });
          return;
        }
        setGenerating(true);
        window.setTimeout(() => {
          navigate({ to: "/studio/image/auto-edit" });
        }, 450);
        return;
      }
      if (!signedIn) {
        navigate({
          to: "/auth",
          search: authSearch("/editor", trimmed ? { prompt: trimmed } : {}),
        });
        return;
      }
      setGenerating(true);
      window.setTimeout(() => {
        navigate({
          to: "/editor",
          search: {
            prompt: trimmed || undefined,
            studioTier:
              quality === "ultra"
                ? "premium"
                : quality === "premium"
                  ? "pro"
                  : "standard",
            workspaceMode: workspace,
            aspectRatio: aspect,
          } as never,
        });
      }, 650);
      return;
    }

    if (!signedIn) {
      navigate({
        to: "/auth",
        search: authSearch("/studio/video", trimmed ? { prompt: trimmed } : {}),
      });
      return;
    }
    if (!videoOk && !admin) {
      navigate({ to: "/pricing" });
      return;
    }
    setGenerating(true);
    window.setTimeout(() => {
      navigate({
        to: "/studio/video",
        search: { prompt: trimmed || undefined } as never,
      });
    }, 650);
  }, [
    mode,
    prompt,
    quality,
    workspace,
    aspect,
    signedIn,
    videoOk,
    admin,
    navigate,
    generating,
  ]);

  const openUpload = () => {
    if (!signedIn) {
      navigate({
        to: "/auth",
        search: authSearch(mode === "image" ? "/editor" : "/studio/video"),
      });
      return;
    }
    navigate({ to: mode === "image" ? "/editor" : "/studio/video" });
  };

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl flex-col px-4 pb-8 pt-4 sm:pt-6">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-8 h-56 w-80 -translate-x-1/2 rounded-full bg-[#FF6A1A]/12 blur-3xl" />
      </div>

      {/* Compact collage — not a crowded horizontal strip */}
      <section className="mx-auto mb-4 grid w-full max-w-xs grid-cols-2 gap-1.5" aria-label="Samples">
        {collage.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setPrompt(examples[i % examples.length])}
            className={cn(
              "relative overflow-hidden border border-white/10 bg-muted/40 shadow-sm transition hover:border-[#FF6A1A]/40",
              i === 0 && "rounded-tl-2xl",
              i === 1 && "rounded-tr-2xl",
              i === 2 && "rounded-bl-2xl",
              i === 3 && "rounded-br-2xl",
              "aspect-[4/3]",
            )}
          >
            <img
              src={s.url}
              alt={s.alt}
              loading="lazy"
              className="h-full w-full object-cover opacity-90"
            />
          </button>
        ))}
      </section>

      {/* Image | Video */}
      <div
        className="mx-auto flex w-full max-w-xs rounded-full border border-white/10 bg-white/5 p-1 backdrop-blur-xl"
        role="tablist"
        aria-label="Media type"
      >
        {(["image", "video"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition",
              mode === m
                ? "bg-[#FF6A1A] text-white shadow-md shadow-orange-500/25"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {m === "image" ? <ImageIcon className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
            {m === "image" ? "Image" : "Video"}
          </button>
        ))}
      </div>

      {/* Glass prompt card */}
      <section
        className="relative mt-4 rounded-3xl border border-white/12 bg-white/[0.06] p-3 shadow-2xl shadow-orange-500/10 backdrop-blur-2xl sm:p-4"
        aria-label="Prompt"
      >
        {generating ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-background/70 backdrop-blur-md">
            <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" />
            <p className="text-sm font-semibold text-foreground">Preparing generation…</p>
            <p className="text-xs text-muted-foreground">Connecting to studio</p>
          </div>
        ) : null}

        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={openUpload}
            className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/8 text-foreground transition hover:border-[#FF6A1A]/45 hover:bg-[#FF6A1A]/10"
            aria-label="Upload"
            title="Upload"
          >
            <Plus className="h-4 w-4" />
          </button>
          <label className="sr-only" htmlFor="studio-prompt">
            Prompt
          </label>
          <textarea
            id="studio-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={placeholder}
            rows={3}
            disabled={generating}
            className="min-h-[4.25rem] w-full resize-none rounded-2xl border-0 bg-transparent px-1 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/80 focus-visible:ring-0"
          />
          <button
            type="button"
            className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/12 bg-white/8 text-muted-foreground transition hover:text-foreground"
            aria-label="Voice input"
            title="Voice input"
          >
            <Mic className="h-4 w-4" />
          </button>
        </div>

        {/* Auto | Composer — joined toggle */}
        {mode === "image" ? (
          <div className="mt-2 flex justify-center">
            <div className="inline-flex rounded-full border border-white/12 bg-black/25 p-0.5">
              {(["auto", "composer"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWorkspace(w)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-[11px] font-semibold capitalize transition",
                    workspace === w
                      ? "bg-white/15 text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {w === "auto" ? "Auto" : "Composer"}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Aspect | Quality — joined toggles */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex rounded-full border border-white/12 bg-black/25 p-0.5">
            {ASPECT_OPTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAspect(a.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                  aspect === a.id
                    ? "bg-white/15 text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {a.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-full border border-white/12 bg-black/25 p-0.5">
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuality(q.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                  quality === q.id
                    ? "bg-[#FF6A1A] text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <Button
          size="lg"
          disabled={generating}
          className="mt-3 h-12 w-full gap-2 rounded-2xl bg-[#FF6A1A] text-base font-bold text-white shadow-lg shadow-orange-500/30 hover:bg-[#ff7a33]"
          onClick={onGenerate}
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {signedIn ? "Generate" : "Sign in to generate"}
            </>
          )}
        </Button>

        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          {mode === "image"
            ? "Text → image from 10 credits · Edit 25 credits"
            : videoOk || !signedIn
              ? "Video uses plan credits"
              : "Video requires a paid plan"}
        </p>
      </section>

      {/* Compact examples */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setPrompt(ex)}
            className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition hover:border-[#FF6A1A]/35"
          >
            {ex.length > 36 ? `${ex.slice(0, 34)}…` : ex}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => navigate({ to: "/pricing" })}
          className="text-xs font-semibold text-[#FF6A1A] hover:underline"
        >
          Upgrade plan
        </button>
        <span className="text-white/20">·</span>
        <button
          type="button"
          onClick={() => {
            if (!signedIn) {
              navigate({ to: "/auth", search: authSearch("/studio/image/auto-edit") });
              return;
            }
            navigate({ to: "/studio/image/auto-edit" });
          }}
          className="text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          Maluto AI restore
        </button>
      </div>

      {/* Adsterra banners only for free / guests */}
      {!paid ? <ResponsiveBanner placement="home-tools" className="mt-5" /> : null}
      {!paid ? <ResponsiveBanner placement="home-lower" className="mt-3" /> : null}
    </main>
  );
}
