/**
 * Primary bottom-nav for clean Studio-first experience:
 * Studio · Pricing · Profile
 * Discover / Maluto AI / Support removed from primary tabs.
 */

export type NavTabId = "studio" | "pricing" | "profile";

export function bottomNavOrder(): NavTabId[] {
  return ["studio", "pricing", "profile"];
}
