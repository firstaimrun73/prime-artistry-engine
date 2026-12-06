/**
 * Creative Studio homepage — Image | Video primary experience.
 * Same UI for guests and signed-in users. Generation uses existing backends.
 * Guests are redirected to auth with prompt/mode preserved.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Image as ImageIcon,
  Video,
  Upload,
  Sparkles,
  ArrowRight,
  Wand2,
  Mic,
  Coins,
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
type WorkspaceMode = "auto" | "composer";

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
  const [workspace, setWorkspace] = useState<WorkspaceMode>("auto");
  const scrollerRef = useRef<HTMLDivElement>(null);

  const examples = mode === "image" ? IMAGE_EXAMPLES : VIDEO_EXAMPLES;
  const samples = useMemo(() => {
    const base = WALKING_MAN_SAMPLES.slice(0, 5);
    return [...base, ...base];
  }, []);

  // Continuous gentle horizontal scroll for sample strip
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let raf = 0;
    let paused = false;
    const step = () => {
      if (!paused && el.scrollWidth > el.clientWidth) {
        el.scrollLeft += 0.35;
        if (el.scrollLeft >= el.scrollWidth / 2) {
          el.scrollLeft = 0;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const pause = () => {
      paused = true;
    };
    const resume = () => {
      paused = false;
    };
    el.addEventListener("pointerdown", pause);
    el.addEventListener("pointerleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", pause);
      el.removeEventListener("pointerleave", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
    };
  }, []);

  const placeholder =
    mode === "image"
      ? workspace === "auto"
        ? "Describe the image or edit — Auto shapes the prompt…"
        : "Write your exact image prompt (Composer)…"
      : "Describe the video or how to animate an image…";

  const onGenerate = useCallback(() => {
    const trimmed = prompt.trim();
    if (mode === "image") {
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
          workspaceMode: workspace,
        } as never,
      });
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
    navigate({
      to: "/studio/video",
      search: { prompt: trimmed || undefined } as never,
    });
  }, [mode, prompt, quality, workspace, signedIn, videoOk, admin, navigate]);

  const applyExample = (text: string) => setPrompt(text);

  return (
    <main className="relative mx-auto w-full max-w-3xl px-4 pt-5 pb-28 sm:pt-8 md:pb-16">
      {/* Soft premium glow */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-64 w-[28rem] -translate-x-1/2 rounded-full bg-[#FF6A1A]/10 blur-3xl" />
      </div>

      {signedIn ? (
        <div className="mb-3 flex items-center justify-end">
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard" })}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur"
          >
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            {(profile?.credits ?? 0).toLocaleString()} credits
          </button>
        </div>
      ) : null}

      <section className="text-center" aria-label="Create">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          What do you want to create?
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Image or Video · describe your idea · choose quality · generate
        </p>
      </section>

      {/* Image | Video */}
      <div
        className="mx-auto mt-5 flex w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-1 shadow-lg shadow-orange-500/5 backdrop-blur-xl"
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
              ? "bg-[#FF6A1A] text-white shadow-md shadow-orange-500/30"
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
              ? "bg-[#FF6A1A] text-white shadow-md shadow-orange-500/30"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Video className="h-4 w-4" />
          Video
        </button>
      </div>

      {/* Scrolling sample gallery */}
      <section className="mt-5" aria-label="Sample previews">
        <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Try something new
        </p>
        <div
          ref={scrollerRef}
          className="flex gap-2.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {samples.map((s, i) => (
            <button
              key={`${s.id}-${i}`}
              type="button"
              onClick={() =>
                applyExample(
                  mode === "image"
                    ? IMAGE_EXAMPLES[i % IMAGE_EXAMPLES.length]
                    : VIDEO_EXAMPLES[i % VIDEO_EXAMPLES.length],
                )
              }
              className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-muted shadow-md shadow-black/20 transition hover:-translate-y-0.5 hover:border-[#FF6A1A]/50 hover:shadow-orange-500/20 sm:h-24 sm:w-20"
            >
              <img
                src={s.url}
                alt={s.alt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Glass prompt bar */}
      <section
        className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 shadow-xl shadow-orange-500/10 backdrop-blur-xl sm:p-4"
        aria-label="Prompt"
      >
        <div className="flex items-stretch gap-2">
          <label className="sr-only" htmlFor="studio-prompt">
            Prompt
          </label>
          <textarea
            id="studio-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={placeholder}
            rows={3}
            className="min-h-[4.5rem] w-full resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-foreground outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-[#FF6A1A]/50"
          />
          <button
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-xl border border-white/10 bg-white/5 text-muted-foreground transition hover:border-[#FF6A1A]/40 hover:text-foreground"
            aria-label="Voice input (coming soon)"
            title="Voice input"
            onClick={() => {
              /* Mic reserved for future Web Speech; does not break generation */
            }}
          >
            <Mic className="h-4 w-4" />
          </button>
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
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-[#FF6A1A]/40 hover:text-foreground"
          >
            <Upload className="h-3.5 w-3.5" />
            {mode === "image" ? "Upload" : "Upload image"}
          </button>

          {mode === "image" ? (
            <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-black/20 p-0.5">
              {(["auto", "composer"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWorkspace(w)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition",
                    workspace === w
                      ? "bg-white/15 text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {w === "auto" ? "Auto" : "Composer"}
                </button>
              ))}
            </div>
          ) : null}

          <div className="ml-auto flex items-center gap-0.5 rounded-full border border-white/10 bg-black/20 p-0.5">
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuality(q.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3",
                  quality === q.id
                    ? "bg-[#FF6A1A] text-white"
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
          className="mt-3 w-full gap-2 rounded-xl bg-[#FF6A1A] text-base font-bold text-white shadow-lg shadow-orange-500/25 hover:bg-[#ff7a33]"
          onClick={onGenerate}
        >
          <Sparkles className="h-4 w-4" />
          {signedIn ? "Generate" : "Sign in to generate"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      {/* Examples */}
      <section className="mt-4" aria-label="Example prompts">
        <div className="flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => applyExample(ex)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-left text-xs font-medium text-foreground/90 transition hover:border-[#FF6A1A]/40 hover:bg-[#FF6A1A]/10"
            >
              {ex.length > 48 ? `${ex.slice(0, 46)}…` : ex}
            </button>
          ))}
        </div>
      </section>

      {mode === "image" ? <AutoEditHomeCard /> : null}

      {mode === "video" ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FF6A1A]/15 text-[#FF6A1A]">
              <Video className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold">Video Studio</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Text-to-video and image-to-video via the live provider. Duration,
                aspect ratio, and quality are set in the full studio.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 border-white/15"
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
          className="flex items-center gap-3 rounded-2xl border border-red-500/20 bg-gradient-to-br from-white/5 to-rose-500/10 p-4 text-left transition hover:border-red-400/40"
        >
          <Wand2 className="h-5 w-5 shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-bold">Maluto AI</p>
            <p className="text-xs text-muted-foreground">One-click photo restore</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => navigate({ to: "/pricing" })}
          className="flex items-center gap-3 rounded-2xl border border-[#FF6A1A]/25 bg-[#FF6A1A]/5 p-4 text-left transition hover:border-[#FF6A1A]/45"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-[#FF6A1A]" />
          <div>
            <p className="text-sm font-bold">Upgrade plan</p>
            <p className="text-xs text-muted-foreground">Credits · higher quality</p>
          </div>
        </button>
      </section>

      {!paid ? <ResponsiveBanner placement="home-tools" className="mt-6" /> : null}
      {!paid ? <DirectLinkAd placement="home-upper" variant="compact" /> : null}
      {!paid ? <ResponsiveBanner placement="home-lower" className="mt-4" /> : null}
    </main>
  );
}
