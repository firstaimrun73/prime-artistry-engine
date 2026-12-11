/**
 * Unified Studio (/editor) — Image | Video in one place.
 * Same shell; mode switch; Video uses crimson accent.
 * Music Studio removed from product surface.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ImageEditor } from "@/components/editor/image/ImageEditor";
import { VideoEditor } from "@/components/editor/video/VideoEditor";
import type { EditorBootstrap, EditorWorkspace } from "@/components/editor/editor-bootstrap";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";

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
      // clear cross-mode reuse noise
      reuseUrl: undefined,
      reuseKind: undefined,
      pendingSmartRemove: undefined,
    }));
  };

  const admin = isAdminEmail(profile?.email);
  const showAds =
    !loading &&
    ( !user ||
      shouldShowAds({
        plan: profile?.plan,
        email: profile?.email,
        isAdmin: admin,
        isGuest: !user,
      }));

  const isVideo = mode === "video";

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-background"
      data-studio-mode={mode}
      style={
        isVideo
          ? ({
              // Crimson accent for Video mode (CSS variable for children)
              ["--studio-accent" as string]: "#DC143C",
            } as React.CSSProperties)
          : ({
              ["--studio-accent" as string]: "#FF5A1F",
            } as React.CSSProperties)
      }
    >
      <div
        className="sticky top-0 z-30 flex flex-col gap-2 border-b border-border/40 bg-background/85 px-3 py-2 backdrop-blur-xl"
      >
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
          <p className="text-sm font-bold tracking-tight">
            Studio{" "}
            <span className="font-medium text-muted-foreground">· {isVideo ? "Video" : "Image"}</span>
          </p>
          <StudioModeSwitch mode={mode} onChange={onModeChange} />
        </div>
        {showAds ? (
          <div className="mx-auto w-full max-w-3xl">
            <AdsterraResponsiveBanner placement="studio-shell-top" />
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1">
        {mode === "video" ? (
          <VideoEditor bootstrap={{ ...bootstrap, workspace: "video" }} />
        ) : (
          <ImageEditor bootstrap={{ ...bootstrap, workspace: "image" }} />
        )}
      </div>

      {showAds ? (
        <div className="mx-auto w-full max-w-3xl px-3 pb-20 pt-2 md:pb-6">
          <AdsterraResponsiveBanner placement="studio-shell-bottom" />
        </div>
      ) : null}
    </div>
  );
}
