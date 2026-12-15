/**
 * Standard product mode prefers H3 Max (not Turbo) for T2V/I2V/V2V
 * when the model satisfies the request. Used by selectApprovedVideoRoute.
 */
export const STANDARD_PREFERRED_MODEL_ID = "h3-max" as const;
export const STANDARD_FALLBACK_MODEL_ID = "h3-max-turbo" as const;
