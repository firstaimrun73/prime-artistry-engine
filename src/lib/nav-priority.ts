/**
 * Simplified bottom-nav for clean Studio-first experience:
 * Studio · Pricing · Profile · Support
 * History and Discover removed from primary nav (soft-disabled).
 */

export type NavTabId = "studio" | "pricing" | "profile" | "support";

export function bottomNavOrder(): NavTabId[] {
  return ["studio", "pricing", "profile", "support"];
}
