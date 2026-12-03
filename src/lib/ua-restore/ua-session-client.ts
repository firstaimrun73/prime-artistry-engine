/** Client helpers for UA restore opt-out cookie (soft geo suggest). */

export const UA_OPT_OUT_COOKIE = "motio_ua_restore_optout";
export const UA_OPT_OUT_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

export function hasUaRestoreOptOut(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith(`${UA_OPT_OUT_COOKIE}=1`));
}

export function setUaRestoreOptOut(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${UA_OPT_OUT_COOKIE}=1; path=/; max-age=${UA_OPT_OUT_MAX_AGE_SEC}; SameSite=Lax`;
}
