/**
 * Global bottom-nav priority for simple mode:
 * Studio → Maluto → Pricing → Profile
 * Discover removed from primary navigation.
 * Focus on Image Studio and Maluto AI.
 */

export type NavTabId = "studio" | "maluto" | "pricing" | "profile";

export function bottomNavOrder(): NavTabId[] {
  return ["studio", "maluto", "pricing", "profile"];
}
