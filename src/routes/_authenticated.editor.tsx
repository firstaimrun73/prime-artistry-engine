/**
 * Unified Studio (/editor) — same AI Studio workspace as guest /studio.
 * Chat-style generation stays in Studio. Pricing & Profile routes untouched.
 *
 * Pending prompt/mode is restored inside AiStudioWorkspace; this route
 * must not clear motio2edit-preset before the workspace consumes it.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import type { StudioMode } from "@/components/studio/StudioModeSwitch";
import { readPendingStudioRequest } from "@/lib/studio/pending-studio-request";

export const Route = createFileRoute("/_authenticated/editor")({
  component: StudioEntry,
});

function readInitialMode(): StudioMode {
  try {
    const reuseRaw = sessionStorage.getItem("motio2edit-reuse");
    if (reuseRaw) {
      const parsed = JSON.parse(reuseRaw) as { kind?: "image" | "video" };
      if (parsed.kind === "video") return "video";
    }
    const pending = readPendingStudioRequest();
    if (pending?.mode === "video") return "video";
    if (pending?.mode === "image") return "image";
    const mode = sessionStorage.getItem("motio2edit-mode");
    if (mode === "video") return "video";
  } catch {
    /* ignore */
  }
  return "image";
}

function StudioEntry() {
  // Read mode once for initial prop; workspace effect restores prompt and clears.
  const [initialMode] = useState<StudioMode>(() => readInitialMode());

  return <AiStudioWorkspace initialMode={initialMode} forceAuthShell />;
}
