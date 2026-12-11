/**
 * Labeled Adsterra banners for free users inside Image Studio.
 * Keeps ad chrome out of the main editor file.
 */
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";

export function ImageStudioTopAd({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="shrink-0 px-2 pt-2">
      <AdsterraResponsiveBanner placement="image-studio-top" className="mb-1" />
    </div>
  );
}

export function ImageStudioMidAd({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="shrink-0 px-2 pb-1">
      <AdsterraResponsiveBanner placement="image-studio-mid" />
    </div>
  );
}
