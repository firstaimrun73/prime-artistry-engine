/**
 * Image Studio ad slots.
 * Top slot disabled — ads under the sticky header distract users.
 * Prefer studio-shell-bottom (below Generate) in the editor route.
 */
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";

/** No longer renders — kept so existing imports stay safe. */
export function ImageStudioTopAd({ show: _show }: { show: boolean }) {
  return null;
}

/** Optional mid placement if a parent still mounts it; prefer bottom shell banner. */
export function ImageStudioMidAd({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="shrink-0 px-2 pb-1">
      <AdsterraResponsiveBanner placement="image-studio-mid" />
    </div>
  );
}
