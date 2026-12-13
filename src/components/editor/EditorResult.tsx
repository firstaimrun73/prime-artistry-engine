import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Download, RefreshCw, Recycle, Share2, RotateCcw, Crown } from "lucide-react";
import { DIRECT_LINK_URL } from "@/config/ads";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";

interface EditorResultProps {
  output: string | null;
  loading: boolean;
  onDownload: () => void;
  onRegenerate: () => void;
  onEditAgain: () => void;
  onShare: () => void;
  onClear: () => void;
  isFree: boolean;
  downloaded: boolean;
  hasSourceImage?: boolean;
}

const btnBase =
  "min-h-[42px] rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F]/35";

export function EditorResult({
  output,
  loading,
  onDownload,
  onRegenerate,
  onEditAgain,
  onShare,
  onClear,
  isFree,
  downloaded,
  hasSourceImage = false,
}: EditorResultProps) {
  const [downloadUnlocked, setDownloadUnlocked] = useState(false);
  const openedAdRef = useRef(false);

  const handleDownloadClick = () => {
    if (isFree && !downloadUnlocked) {
      if (!openedAdRef.current) {
        openedAdRef.current = true;
        try {
          window.open(DIRECT_LINK_URL, "_blank", "noopener,noreferrer");
        } catch {
          /* ignore */
        }
      }
      setDownloadUnlocked(true);
      return;
    }
    onDownload();
  };

  return (
    <>
      {output && !loading && (
        <div className="space-y-2.5 animate-fade-in">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Button
              variant="default"
              className={`${btnBase} bg-[#FF5A1F] text-white hover:bg-[#FF5A1F]/90 shadow-sm shadow-[#FF5A1F]/25`}
              onClick={handleDownloadClick}
            >
              <Download className="mr-1.5 h-4 w-4" /> Download
            </Button>
            {hasSourceImage ? (
              <Button
                variant="outline"
                className={`${btnBase} border-border/70 bg-card/40 backdrop-blur-sm hover:border-[#FF5A1F]/40`}
                onClick={onEditAgain}
              >
                <Recycle className="mr-1.5 h-4 w-4" /> Edit Again
              </Button>
            ) : (
              <Button
                variant="outline"
                className={`${btnBase} border-border/70 bg-card/40 backdrop-blur-sm hover:border-[#FF5A1F]/40`}
                onClick={onRegenerate}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" /> Regenerate
              </Button>
            )}
            <Button
              variant="outline"
              className={`${btnBase} border-border/70 bg-card/40 backdrop-blur-sm hover:border-[#FF5A1F]/40`}
              onClick={onShare}
            >
              <Share2 className="mr-1.5 h-4 w-4" /> Share
            </Button>
          </div>
          <Button
            variant="ghost"
            className={`${btnBase} w-full text-muted-foreground hover:text-foreground`}
            onClick={onClear}
          >
            <RotateCcw className="mr-1.5 h-4 w-4" /> New Edit
          </Button>

          {/* Soft subscription sell — free users only, after a successful result */}
          {isFree && (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
              <div className="flex items-start gap-2.5">
                <Crown className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground">Remove watermark & unlock more</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    Paid plans: higher limits, video, and clean downloads.
                  </p>
                  <Button asChild size="sm" variant="secondary" className="mt-2 h-8 text-xs">
                    <Link to="/pricing">See plans</Link>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {isFree && (
            <div className="pt-1">
              <AdsterraResponsiveBanner placement="image-studio-result" />
            </div>
          )}
        </div>
      )}

      {downloaded && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card/60 p-3 text-sm shadow-sm backdrop-blur-sm animate-fade-in">
          <span className="text-muted-foreground">Saved! What next?</span>
          <Button size="sm" variant="secondary" className="rounded-lg" onClick={onClear}>
            <RotateCcw className="mr-1.5 h-4 w-4" /> New Edit
          </Button>
          {isFree && (
            <Button asChild size="sm" variant="outline" className="rounded-lg">
              <Link to="/pricing">Upgrade</Link>
            </Button>
          )}
        </div>
      )}
    </>
  );
}
