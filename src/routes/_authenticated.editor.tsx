/**
 * Authenticated /editor — Motio2edit Studio workspace.
 * Image default. Image | Video segmented toggle.
 * Prompt preserved across mode switches via sessionStorage.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ImageEditor } from "@/components/editor/image/ImageEditor";
import { VideoEditor } from "@/components/editor/video/VideoEditor";
import type { EditorBootstrap, EditorWorkspace } from "@/components/editor/editor-bootstrap";
import { cn } from "@/lib/utils";
import { Image as ImageIcon, Video } from "lucide-react";
import { ResponsiveBanner } from "@/components/ads";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import { StudioTrySomethingNew } from "@/components/studio/StudioPromptBridge";

export const Route = createFileRoute("/_authenticated/editor")({
  component: EditorEntry,
});

const PROMPT_KEY = "motio2edit-studio-prompt";

function readBootstrap(): EditorBootstrap {
  const defaults: EditorBootstrap = { workspace: "image" };
  try {
    let workspace: EditorWorkspace = "image";
    let initialPrompt: string | undefined;
    let pendingSmartRemove = false;
    let reuseUrl: string | undefined;
    let reuseKind: "image" | "video" | undefined;

    const reuseRaw = sessionStorage.getItem("motio2edit-reuse");
    if (reuseRaw) {
      sessionStorage.removeItem("motio2edit-reuse");
      const parsed = JSON.parse(reuseRaw) as { url?: string; kind?: "image" | "video" };
      if (parsed.url) {
        reuseUrl = parsed.url;
        reuseKind = parsed.kind === "video" ? "video" : "image";
        workspace = reuseKind;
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
      if (parsed.mode === "image" || parsed.mode === "video") workspace = parsed.mode;
      if (typeof parsed.prompt === "string" && parsed.prompt.length > 0) {
        initialPrompt = parsed.prompt;
      }
      if (parsed.smartRemove) pendingSmartRemove = true;
    }

    const mode = sessionStorage.getItem("motio2edit-mode");
    if (mode === "image" || mode === "video") {
      workspace = mode;
      sessionStorage.removeItem("motio2edit-mode");
    }

    if (!initialPrompt) {
      const saved = sessionStorage.getItem(PROMPT_KEY);
      if (saved && saved.trim()) initialPrompt = saved;
    }

    return {
      workspace,
      initialPrompt,
      reuseUrl,
      reuseKind,
      pendingSmartRemove: pendingSmartRemove || undefined,
    };
  } catch {
    return defaults;
  }
}

function EditorEntry() {
  const { profile } = useAuth();
  const admin = isAdminEmail(profile?.email);
  const paid = admin || isPaidPlan(profile?.plan);

  const [bootstrap, setBootstrap] = useState<EditorBootstrap | null>(null);
  const [workspace, setWorkspace] = useState<EditorWorkspace>("image");

  useEffect(() => {
    const b = readBootstrap();
    setBootstrap(b);
    setWorkspace(b.workspace);
  }, []);

  const switchWorkspace = useCallback((next: EditorWorkspace) => {
    setWorkspace(next);
    try {
      sessionStorage.setItem("motio2edit-mode", next);
    } catch {
      /* ignore */
    }
  }, []);

  if (!bootstrap) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-pulse rounded-full bg-primary/30" aria-hidden />
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div
        className={cn(
          "z-30 shrink-0 border-b border-border/40",
          "bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65",
          "dark:bg-black/50 dark:border-white/10",
        )}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-4 lg:max-w-7xl">
          <div
            role="tablist"
            aria-label="Studio mode"
            className={cn(
              "inline-flex items-center rounded-full p-0.5",
              "border border-border/60 bg-secondary/40 shadow-sm",
              "dark:bg-white/5 dark:border-white/10",
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspace === "image"}
              onClick={() => switchWorkspace("image")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-all",
                workspace === "image"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden />
              Image
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspace === "video"}
              onClick={() => switchWorkspace("video")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-all",
                workspace === "video"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Video className="h-3.5 w-3.5" aria-hidden />
              Video
            </button>
          </div>
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Motio2edit Studio
          </span>
        </div>
      </div>

      {!paid ? (
        <div className="shrink-0 px-3 pt-1.5 sm:px-4">
          <div className="mx-auto w-full max-w-6xl lg:max-w-7xl">
            <ResponsiveBanner placement="studio-workspace-top" />
          </div>
        </div>
      ) : null}

      <div className="h-0 min-h-0 min-w-0 flex-1 overflow-hidden">
        {workspace === "video" ? (
          <VideoEditor bootstrap={{ ...bootstrap, workspace: "video" }} />
        ) : (
          <ImageEditor bootstrap={{ ...bootstrap, workspace: "image" }} />
        )}
      </div>

      <StudioTrySomethingNew mediaType={workspace === "video" ? "video" : "image"} />
    </div>
  );
}
