/**
 * One-time handoff of guest Studio prompt + mode across /auth → /editor.
 * Consumed exactly once by AiStudioWorkspace after auth is ready.
 */
export type PendingStudioRequest = {
  version: 1;
  prompt: string;
  mode: "image" | "video";
  createdAt: number;
};

const KEY = "motio2edit-preset";
const MAX_AGE_MS = 30 * 60 * 1000;

export function savePendingStudioRequest(
  prompt: string,
  mode: "image" | "video",
): void {
  const value: PendingStudioRequest = {
    version: 1,
    prompt: prompt.trim(),
    mode,
    createdAt: Date.now(),
  };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
    sessionStorage.setItem("motio2edit-mode", mode);
  } catch {
    /* ignore quota / private mode */
  }
}

export function readPendingStudioRequest(): PendingStudioRequest | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PendingStudioRequest;
    if (value.version !== 1) return null;
    if (value.mode !== "image" && value.mode !== "video") return null;
    if (typeof value.prompt !== "string") return null;
    if (Date.now() - value.createdAt > MAX_AGE_MS) return null;
    return value;
  } catch {
    return null;
  }
}

export function clearPendingStudioRequest(): void {
  try {
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem("motio2edit-mode");
  } catch {
    /* ignore */
  }
}
