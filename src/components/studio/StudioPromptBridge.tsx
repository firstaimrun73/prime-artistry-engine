/**
 * Prompt bridge: Try Something New and mode-switch persistence.
 * Mounted by Studio shell; ImageEditor listens for "motio2edit-prompt" events.
 */
import { useEffect } from "react";
import { TrySomethingNewPanel } from "@/components/studio/TrySomethingNewPanel";

const PROMPT_KEY = "motio2edit-studio-prompt";

export function dispatchStudioPrompt(prompt: string) {
  try {
    sessionStorage.setItem(PROMPT_KEY, prompt);
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("motio2edit-prompt", { detail: prompt }));
  }
}

/** Floating samples for the current media type */
export function StudioTrySomethingNew({ mediaType }: { mediaType: "image" | "video" }) {
  return (
    <TrySomethingNewPanel
      mediaType={mediaType}
      onSelectPrompt={dispatchStudioPrompt}
    />
  );
}

/** Hook for ImageEditor / VideoEditor to receive external prompt fills */
export function useStudioPromptBridge(setPrompt: (p: string) => void) {
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail === "string" && detail.trim()) {
        setPrompt(detail);
      }
    };
    window.addEventListener("motio2edit-prompt", handler);
    return () => window.removeEventListener("motio2edit-prompt", handler);
  }, [setPrompt]);
}
