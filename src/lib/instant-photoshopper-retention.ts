/**
 * Instant Photoshopper media retention policy (configurable).
 * Cleanup should run via scheduled job / Supabase cron — not in the browser.
 * Do not use personal Cloudflare R2 for chat media; use the app "uploads" bucket.
 */
export const INSTANT_PHOTOSHOPPER_RETENTION = {
  /** Temporary upload retention while job is not active (days). */
  tempUploadDays: 14,
  /** Deliverable download window after completion (days). */
  deliverableDays: 30,
  /** Abandoned requests without activity (days). */
  abandonedDays: 7,
} as const;
