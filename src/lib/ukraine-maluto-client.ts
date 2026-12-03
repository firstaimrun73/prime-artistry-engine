/**
 * Client-side helpers for Ukraine Maluto limits.
 * Real source of truth must be server-side (KV/DB).
 * localStorage is only a temporary bridge so the UI can work while payment is wired.
 */

import type { UkraineMalutoLimit } from "./ukraine-maluto";

const STORAGE_KEY = "ua-maluto-limit-v1";

export function readUkraineLimitClient(): UkraineMalutoLimit | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as UkraineMalutoLimit;
    if (typeof data.remaining !== "number" || data.remaining < 0) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeUkraineLimitClient(limit: UkraineMalutoLimit): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limit));
  } catch {
    /* ignore */
  }
}

export function consumeOneUkraineGenerationClient(): number {
  const current = readUkraineLimitClient();
  if (!current || current.remaining <= 0) return 0;
  const next = { ...current, remaining: current.remaining - 1 };
  writeUkraineLimitClient(next);
  return next.remaining;
}

export function grantUkrainePackClient(gens: number): UkraineMalutoLimit {
  const now = Date.now();
  const limit: UkraineMalutoLimit = {
    remaining: gens,
    purchasedAt: now,
    expiresAt: now + 30 * 24 * 60 * 60 * 1000, // 30 days soft expiry
    packGens: gens,
  };
  writeUkraineLimitClient(limit);
  return limit;
}
