/**
 * Unified Studio (/editor) — same AI Studio workspace as guest /studio.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import type { StudioMode } from "@/components/studio/StudioModeSwitch";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/editor")({
  head: () =>
    pageHead({
      title: "AI Studio — Motio2edit",
      description: "Create and edit images and videos in Motio2edit Studio.",
      path: "/editor",
      noindex: true,
    }),
  component: StudioEntry,
});

function readInitialMode(): StudioMode {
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

function StudioEntry() {
  const [initialMode] = useState<StudioMode>(() => readInitialMode());

  useEffect(() => {
    try {
      sessionStorage.removeItem("motio2edit-mode");
      const presetRaw = sessionStorage.getItem("motio2edit-preset");
      if (presetRaw) {
        sessionStorage.removeItem("motio2edit-preset");
      }
      sessionStorage.removeItem("motio2edit-reuse");
    } catch {
      /* ignore */
    }
  }, []);

  return <AiStudioWorkspace initialMode={initialMode} forceAuthShell />;
}
