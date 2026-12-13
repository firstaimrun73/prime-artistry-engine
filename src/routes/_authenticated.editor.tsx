/**
 * Unified Studio (/editor) — Image | Video in one place.
 * Hardened: wait for auth profile before mounting editors (prevents blank/crash).
 * Video mode: free users see upgrade CTA instead of a broken editor.
 *
 * Ads: no sticky-header banners, no sponsor Direct Link on Studio.
 * Adsterra banner only below the editor (under Generate area).
 *
 * Scroll: content area is min-h-0 flex-1 overflow-y-auto so result view
 * scrolls reliably on mobile (output page fix).
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";
import { ImageEditor } from "@/components/editor/image/ImageEditor";
import { VideoEditor } from "@/components/editor/video/VideoEditor";
import type { EditorBootstrap, EditorWorkspace } from "@/components/editor/editor-bootstrap";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo, shouldShowAds } from "@/lib/policy";
import { Button } from "@/components/ui/button";
import { Loader2, Video } from "lucide-react";

export const Route = createFileRoute("/_authenticated/editor")({
  component: StudioEntry,
});

function readInitialWorkspace(): EditorWorkspace {
  try {
    const reuseRaw = sessionStorage.getItem("motio2edit-reuse");
    if (reuseRaw) {
      const parsed = JSON.parse(reuseRaw) as { kind?: "image" | "video" };
      if (parsed.kind === "video") return "video";
    }
    const presetRaw = sessionStorage.getItem("motio2edit-preset");
    if (presetRaw) {
      const parsed = JSON.parse(presetRaw) as { mode?: "image" | "video" };
      if (parsed.mode === "video") return "video";
    }
    const mode = sessionStorage.getItem("motio2edit-mode");
    if (mode === "video") return "video";
  } catch {
    /* ignore */
  }
  return "image";
}

function readBootstrap(workspace: EditorWorkspace): EditorBootstrap {
  let initialPrompt: string | undefined;
  let pendingSmartRemove = false;
  let reuseUrl: string | undefined;
  let reuseKind: "image" | "video" | undefined;

  try {
    const reuseRaw = sessionStorage.getItem("motio2edit-reuse");
    if (reuseRaw) {
      sessionStorage.removeItem("motio2edit-reuse");
      const parsed = JSON.parse(reuseRaw) as { url?: string; kind?: "image" | "video" };
      if (parsed.url) {
        reuseUrl = parsed.url;
        reuseKind = parsed.kind === "video" ? "video" : "image";
      }
    }
    const presetRaw = sessionStorage.getItem("motio2edit-preset");
    if (presetRaw) {
      sessionStorage.removeItem("motio2edit-preset");
      const parsed = JSON.parse(presetRaw) as {
        prompt?: string;
        mode?: "image" | "video";
        smartRemove?: boolean;
      };
      if (typeof parsed.prompt === "string" && parsed.prompt.length > 0) {
        initialPrompt = parsed.prompt;
      }
      if (parsed.smartRemove) pendingSmartRemove = true;
    }
    sessionStorage.removeItem("motio2edit-mode");
  } catch {
    /* ignore */
  }

  return {
    workspace,
    initialPrompt,
    reuseUrl,
    reuseKind,
    pendingSmartRemove: pendingSmartRemove || undefined,
  };
}

function StudioEntry() {
  const { user, profile, loading } = useAuth();
  const [mode, setMode] = useState<StudioMode>(() => readInitialWorkspace());
  const [bootstrap, setBootstrap] = useState<EditorBootstrap>(() =>
    readBootstrap(readInitialWorkspace()),
  );

  useEffect(() => {
    try {
      sessionStorage.setItem("motio2edit-mode", mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  const onModeChange = (next: StudioMode) => {
    setMode(next);
    setBootstrap((prev) => ({
      ...prev,
      workspace: next,
      reuseUrl: undefined,
      reuseKind: undefined,
      pendingSmartRemove: undefined,
    }));
  };

  const admin = isAdminEmail(profile?.email);
  const showAds =
    !loading &&
    (!user ||
      shouldShowAds({
        plan: profile?.plan,
        email: profile?.email,
        isAdmin: admin,
        isGuest: !user,
      }));

  const videoOk = canAccessVideo({
    plan: profile?.plan,
    email: profile?.email,
    isAdmin: admin,
  });

  const isVideo = mode === "video";
  const shellStyle = {
    ["--studio-accent" as string]: isVideo ? "#DC143C" : "#FF5A1F",
  } as CSSProperties;

  if (loading || !profile) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-sm text-muted-foreground">Opening Studio…</p>
      </div>
    );
  }

  return (
    <div
      className="flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-background"
      data-studio-mode={mode}
      style={shellStyle}
    >
      {/* Compact mode switch only — no ads under the sticky header */}
      <div className="sticky top-0 z-30 shrink-0 border-b border-border/40 bg-background/85 px-3 py-2 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
          <p className="text-sm font-bold tracking-tight">
            Studio{" "}
            <span className="font-medium text-muted-foreground">· {isVideo ? "Video" : "Image"}</span>
          </p>
          <StudioModeSwitch mode={mode} onChange={onModeChange} />
        </div>
      </div>

      {/* Scrollable main — fixes output / result page not scrolling on mobile */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {mode === "video" ? (
          videoOk ? (
            <VideoEditor bootstrap={{ ...bootstrap, workspace: "video" }} />
          ) : (
            <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg"
                style={{ backgroundColor: "#DC143C" }}
              >
                <Video className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold">Video is on paid plans</h2>
              <p className="text-sm text-muted-foreground">
                Switch back to Image anytime, or upgrade to generate video in Studio.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button type="button" variant="outline" onClick={() => onModeChange("image")}>
                  Use Image
                </Button>
                <Button asChild style={{ backgroundColor: "#DC143C" }}>
                  <Link to="/pricing">Upgrade</Link>
                </Button>
              </div>
            </div>
          )
        ) : (
          <ImageEditor bootstrap={{ ...bootstrap, workspace: "image" }} />
        )}

        {/* Banner only below Generate / editor — no sponsor cards on Studio */}
        {showAds ? (
          <div className="mx-auto w-full max-w-3xl px-3 pb-24 pt-3 md:pb-8">
            <AdsterraResponsiveBanner placement="studio-shell-bottom" />
          </div>
        ) : (
          <div className="pb-20 md:pb-6" />
        )}
      </div>
    </div>
  );
}
