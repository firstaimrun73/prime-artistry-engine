/** Instant Photoshopper server-side price math. Never trust client totals. */

export type PsKind = "photo" | "video";
export type PsTask =
  | "retouch"
  | "remove"
  | "composite"
  | "restore"
  | "trim"
  | "edit"
  | "adv";
export type PsTurnaround = "std" | "rush";

/** Fallback bases if ps_pricing table is unavailable (must match migration). */
export const PS_BASE_USD: Record<PsTask, number> = {
  retouch: 5,
  remove: 8,
  composite: 15,
  restore: 1.5,
  trim: 25,
  edit: 45,
  adv: 70,
};

export function computePsPrice(input: {
  kind: PsKind;
  task: PsTask;
  itemCount: number;
  videoMinutes?: number;
  res4k?: boolean;
  turnaround: PsTurnaround;
  baseUsd?: number;
}): { priceUsd: number; custom: boolean } {
  const n = Math.max(1, Math.floor(input.itemCount || 1));
  const base = input.baseUsd ?? PS_BASE_USD[input.task] ?? 5;
  let raw = 0;

  if (input.kind === "photo") {
    raw = base * (1 + (n - 1) * 0.6) * (n > 10 ? 0.85 : 1);
  } else {
    const minutes = Math.max(1, Number(input.videoMinutes) || 1);
    raw =
      base *
      n *
      (1 + Math.max(0, minutes - 1) * 0.25) *
      (input.res4k ? 1.25 : 1);
  }

  if (input.turnaround === "rush") raw *= 1.5;

  const floor = input.task === "restore" ? 1.5 : 5;
  const ceil = 100;

  if (raw > ceil) return { priceUsd: ceil, custom: true };

  const priceUsd = Math.max(floor, Math.round(raw * 100) / 100);
  return { priceUsd, custom: false };
}

export const PS_TASK_LABELS: Record<PsTask, string> = {
  retouch: "Retouch / cleanup",
  remove: "Object / person remove",
  composite: "Composite / blend",
  restore: "Photo restoration",
  trim: "Video trim / cut",
  edit: "Full photo edit",
  adv: "Advanced / creative",
};
