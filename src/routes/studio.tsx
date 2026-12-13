/**
 * /studio — public Studio entry.
 * Guests see the full Studio shell (Image | Video) so they understand the product.
 * Generate / paid actions still require sign-in.
 * Logged-in users go straight to /editor.
 */
import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { useAuth } from "@/lib/auth";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { Button } from "@/components/ui/button";
import { Loader2, Image as ImageIcon, Video, Mic, Sparkles, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Studio — Motio2edit" },
      {
        name: "description",
        content: "AI Image & Video Studio — upload, describe, generate. Motio2edit.",
      },
      { property: "og:title", content: "Studio — Motio2edit" },
    ],
  }),
  component: StudioLayout,
});

function StudioLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/studio") return <Outlet />;
  return <StudioOpen />;
}

function StudioOpen() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<StudioMode>("image");
  const [prompt, setPrompt] = useState("");

  // Logged-in → full editor
  useEffect(() => {
    if (loading) return;
    if (user) {
      try {
        sessionStorage.setItem("motio2edit-mode", mode);
      } catch {
        /* ignore */
      }
      void navigate({ to: "/editor" });
    }
  }, [user, loading, navigate, mode]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  // Still loading auth resolution for logged-in path
  if (user) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  const isVideo = mode === "video";
  const accent = isVideo ? "#DC143C" : "#FF6A1A";

  const goAuth = () => {
    try {
      sessionStorage.setItem("motio2edit-mode", mode);
      if (prompt.trim()) {
        sessionStorage.setItem(
          "motio2edit-preset",
          JSON.stringify({ prompt: prompt.trim(), mode }),
        );
      }
    } catch {
      /* ignore */
    }
    void navigate({
      to: "/auth",
      search: { redirect: "/editor", mode: "signin" as const },
    });
  };

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-[#0E0C0A] text-[#F5F1EC]"
      data-studio-mode={mode}
    >
      <Header />

      {/* Glassy sticky mode bar */}
      <div className="sticky top-14 z-30 border-b border-white/10 bg-black/50 px-3 py-2.5 backdrop-blur-2xl sm:top-16">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
          <p className="text-sm font-bold tracking-tight text-white">
            Studio{" "}
            <span className="font-medium text-white/50">· {isVideo ? "Video" : "Image"}</span>
          </p>
          <StudioModeSwitch mode={mode} onChange={setMode} />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 pb-28">
        {/* Upload canvas — geometric aligned */}
        <button
          type="button"
          onClick={goAuth}
          className={cn(
            "group relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed transition",
            "border-white/20 bg-white/[0.03] hover:border-white/35 hover:bg-white/[0.06]",
          )}
        >
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg"
            style={{ backgroundColor: accent }}
          >
            <Upload className="h-6 w-6" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white">
              {isVideo ? "Upload a video or start from text" : "Upload a photo or start from text"}
            </p>
            <p className="mt-1 text-xs text-white/45">
              Sign in to upload · PNG, JPG, WEBP{isVideo ? ", MP4" : ""}
            </p>
          </div>
        </button>

        {/* Prompt bar */}
        <div className="rounded-2xl border border-white/12 bg-black/40 p-3 shadow-lg backdrop-blur-xl">
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={goAuth}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Voice input"
            >
              <Mic className="h-4 w-4" />
            </button>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isVideo
                  ? "Describe the video you want…"
                  : "Describe the edit or image you want…"
              }
              rows={2}
              className="min-h-[2.5rem] flex-1 resize-none bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-white/12 bg-white/5 p-0.5 text-[11px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1 text-white">Auto</span>
              <span className="px-3 py-1 text-white/45">Composer</span>
            </div>
            <Button
              type="button"
              onClick={goAuth}
              className="h-10 rounded-xl px-5 font-semibold text-white shadow-md"
              style={{ backgroundColor: accent }}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              Generate
            </Button>
          </div>
        </div>

        {/* Mode chips */}
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
              !isVideo
                ? "border-white/20 bg-white/10 text-white"
                : "border-white/10 text-white/50",
            )}
          >
            <ImageIcon className="h-3.5 w-3.5" /> Image
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
              isVideo
                ? "border-red-500/40 bg-red-500/15 text-red-200"
                : "border-white/10 text-white/50",
            )}
          >
            <Video className="h-3.5 w-3.5" /> Video
          </span>
        </div>

        <p className="text-center text-[11px] leading-snug text-white/40">
          Motion2Ai can do mistakes. Please double-check responses.
        </p>

        <div className="pt-1">
          <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-white/30">
            Ads
          </div>
          <AdsterraResponsiveBanner placement="studio-guest-bottom" />
        </div>

        <p className="text-center text-xs text-white/40">
          Already have an account?{" "}
          <Link to="/auth" search={{ mode: "signin", redirect: "/editor" }} className="font-semibold text-[#FF6A1A] hover:underline">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
