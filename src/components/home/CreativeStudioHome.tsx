/**
 * Creative Studio homepage — Image | Video primary experience.
 * Same UI for guests and signed-in users. Generation uses existing backends.
 * Guests are redirected to auth with prompt/mode preserved.
 */
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Image as ImageIcon,
  Video,
  Upload,
  Sparkles,
  ArrowRight,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan, canAccessVideo } from "@/lib/policy";
import type { PlanId } from "@/lib/plans";
import { WALKING_MAN_SAMPLES } from "@/lib/samples/walking-man";
import { AutoEditHomeCard } from "@/components/home/AutoEditHomeCard";
import { ResponsiveBanner, DirectLinkAd } from "@/components/ads";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MediaMode = "image" | "video";
type QualityId = "standard" | "premium" | "ultra";

const IMAGE_EXAMPLES = [
  "Cinematic portrait photo, soft natural light, sharp focus",
  "Restore this old faded photograph and remove scratches",
  "Product shot on clean white background, commercial lighting",
  "Travel landscape at golden hour, vivid colors",
];

const VIDEO_EXAMPLES = [
  "A man walking alone on a quiet road at dusk, cinematic",
  "Gentle camera push-in on a product, soft studio light",
  "Waves on a beach at sunset, calm motion",
  "Animate this photo with subtle natural movement",
];

const QUALITY_OPTIONS: {
  id: QualityId;
  label: string;
  imageHint: string;
  videoHint: string;
}[] = [
  {
    id: "standard",
    label: "Standard",
    imageHint: "Fast · everyday quality",
    videoHint: "Short clips · 480p–720p",
  },
  {
    id: "premium",
    label: "Premium",
    imageHint: "Sharper detail · better adherence",
    videoHint: "HD · longer clips",
  },
  {
    id: "ultra",
    label: "Ultra AI",
    imageHint: "Highest fidelity",
    videoHint: "Top quality where available",
  },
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

  const examples = mode === "image" ? IMAGE_EXAMPLES : VIDEO_EXAMPLES;
  const samples = useMemo(() => WALKING_MAN_SAMPLES.slice(0, 5), []);

  const placeholder =
    mode === "image"
      ? "Describe the image you want, or a photo edit…"
      : "Describe the video or how to animate an image…";

  const onGenerate = useCallback(() => {
    const trimmed = prompt.trim();
    if (mode === "image") {
      // Restoration-style prompts → Maluto AI
      const restoreLike =
        /\b(restore|restoration|scratches?|faded|old photo|old photograph|repair|clarify|clearer)\b/i.test(
          trimmed,
        );
      if (restoreLike) {
        if (!signedIn) {
          navigate({
            to: "/auth",
            search: authSearch("/studio/image/auto-edit"),
          });
          return;
        }
        navigate({ to: "/studio/image/auto-edit" });
        return;
      }
      if (!signedIn) {
        navigate({
          to: "/auth",
          search: authSearch("/editor", trimmed ? { prompt: trimmed } : {}),
        });
        return;
      }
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
        } as never,
      });
      return;
    }

    // Video mode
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
    navigate({
      to: "/studio/video",
      search: { prompt: trimmed || undefined } as never,
    });
  }, [mode, prompt, quality, signedIn, videoOk, admin, navigate]);

  const applyExample = (text: string) => {
    setPrompt(text);
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:pt-8 md:pb-16">
      {/* Heading */}
      <section className="text-center" aria-label="Create">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          What do you want to create?
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Choose Image or Video, describe your idea, pick quality, and generate.
        </p>
      </section>

      {/* Image | Video toggle */}
      <div
        className="mx-auto mt-5 flex w-full max-w-sm rounded-2xl border border-border/80 bg-card/80 p-1 shadow-sm backdrop-blur"
        role="tablist"
        aria-label="Media type"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "image"}
          onClick={() => setMode("image")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition",
            mode === "image"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <ImageIcon className="h-4 w-4" />
          Image
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "video"}
          onClick={() => setMode("video")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition",
            mode === "video"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Video className="h-4 w-4" />
          Video
        </button>
      </div>

      {/* Floating sample previews */}
      <section className="mt-5" aria-label="Sample previews">
        <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {samples.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                applyExample(
                  mode === "image"
                    ? IMAGE_EXAMPLES[i % IMAGE_EXAMPLES.length]
                    : VIDEO_EXAMPLES[i % VIDEO_EXAMPLES.length],
                )
              }
              className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted shadow-md transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg sm:h-24 sm:w-20"
            >
              <img
                src={s.url}
                alt={s.alt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-1 pb-1 pt-3 text-[9px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                Try
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Prompt bar */}
      <section
        className="mt-3 rounded-2xl border border-border/80 bg-card/90 p-3 shadow-lg shadow-orange-500/5 backdrop-blur sm:p-4"
        aria-label="Prompt"
      >
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="studio-prompt">
            Prompt
          </label>
          <textarea
            id="studio-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={placeholder}
            rows={3}
            className="min-h-[4.5rem] w-full resize-none rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!signedIn) {
                navigate({
                  to: "/auth",
                  search: authSearch(
                    mode === "image" ? "/editor" : "/studio/video",
                  ),
                });
                return;
              }
              navigate({
                to: mode === "image" ? "/editor" : "/studio/video",
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
          >
            <Upload className="h-3.5 w-3.5" />
            {mode === "image" ? "Upload photo" : "Upload image"}
          </button>

          {/* Quality */}
          <div className="ml-auto flex items-center gap-1 rounded-full border border-border/70 bg-background p-0.5">
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuality(q.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3",
                  quality === q.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title={mode === "image" ? q.imageHint : q.videoHint}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-2 text-[11px] text-muted-foreground">
          {mode === "image"
            ? QUALITY_OPTIONS.find((q) => q.id === quality)?.imageHint
            : QUALITY_OPTIONS.find((q) => q.id === quality)?.videoHint}
          {mode === "video" && signedIn && !videoOk && !admin
            ? " · Video requires a paid plan"
            : null}
        </p>

        <Button
          size="lg"
          className="mt-3 w-full gap-2 rounded-xl text-base font-bold"
          onClick={onGenerate}
        >
          <Sparkles className="h-4 w-4" />
          {signedIn ? "Generate" : "Sign in to generate"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      {/* Example prompts */}
      <section className="mt-4" aria-label="Example prompts">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Try an example
        </p>
        <div className="flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => applyExample(ex)}
              className="rounded-full border border-border/70 bg-card px-3 py-1.5 text-left text-xs font-medium text-foreground/90 transition hover:border-primary/40 hover:bg-primary/5"
            >
              {ex.length > 48 ? `${ex.slice(0, 46)}…` : ex}
            </button>
          ))}
        </div>
      </section>

      {/* Maluto restore card — keeps one-click before/after */}
      {mode === "image" ? <AutoEditHomeCard /> : null}

      {mode === "video" ? (
        <section className="mt-6 rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Video className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold">Video Studio</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Text-to-video and image-to-video with real provider generation.
                Choose duration, aspect ratio, and quality in the full studio.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => {
                  if (!signedIn) {
                    navigate({
                      to: "/auth",
                      search: authSearch("/studio/video"),
                    });
                    return;
                  }
                  if (!videoOk && !admin) {
                    navigate({ to: "/pricing" });
                    return;
                  }
                  navigate({ to: "/studio/video" });
                }}
              >
                Open Video Studio
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Quick tools */}
      <section className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="More tools">
        <button
          type="button"
          onClick={() => {
            if (!signedIn) {
              navigate({
                to: "/auth",
                search: authSearch("/studio/image/auto-edit"),
              });
              return;
            }
            navigate({ to: "/studio/image/auto-edit" });
          }}
          className="flex items-center gap-3 rounded-2xl border border-red-200/60 bg-gradient-to-br from-white to-rose-50 p-4 text-left transition hover:border-red-300 dark:from-zinc-900 dark:to-rose-950/20"
        >
          <Wand2 className="h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-bold">Maluto AI</p>
            <p className="text-xs text-muted-foreground">One-click photo restore</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => navigate({ to: "/pricing" })}
          className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-left transition hover:border-primary/40"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">Pricing & Upgrade</p>
            <p className="text-xs text-muted-foreground">More credits · higher quality</p>
          </div>
        </button>
      </section>

      {!paid ? <ResponsiveBanner placement="home-tools" className="mt-6" /> : null}
      {!paid ? <DirectLinkAd placement="home-upper" variant="compact" /> : null}
      {!paid ? <ResponsiveBanner placement="home-lower" className="mt-4" /> : null}
    </main>
  );
}
