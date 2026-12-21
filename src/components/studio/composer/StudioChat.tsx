import { Link } from "@tanstack/react-router";
import { Download, RotateCcw, Save, Sparkles } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { PixelBlockProgress } from "@/components/studio/PixelBlockProgress";
import { INSTANT_PHOTOSHOPPER_ROUTE } from "./studioOptions";

export type StudioMessage = {
  id: string;
  role: "user" | "ai";
  prompt?: string;
  mediaPreview?: string | null;
  mediaKind?: "image" | "video" | null;
  status?: "preparing" | "submitting" | "generating" | "finalizing" | "completed" | "error";
  statusText?: string;
  resultUrl?: string | null;
  resultKind?: "image" | "video";
  error?: string;
};

function isInsufficientCredits(text?: string): boolean {
  if (!text) return false;
  return /INSUFFICIENT_CREDITS|not enough credits|insufficient credit/i.test(text);
}

/** Small, secondary assistant line (glassy, not a promo card). */
function AssistantNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-foreground/10 bg-card/50 px-3 py-2 text-xs text-foreground/70 backdrop-blur-xl">
      {children}
    </p>
  );
}

export function StudioChat({
  messages,
  accent,
  isGuest,
  endRef,
  onContinue,
  onReusePrompt,
  mode = "image",
}: {
  messages: StudioMessage[];
  accent: string;
  isGuest: boolean;
  endRef: RefObject<HTMLDivElement | null>;
  onContinue: (m: StudioMessage) => void;
  onReusePrompt: (prompt: string) => void;
  /** Active studio mode — drives pixel tile color (orange image / crimson video). */
  mode?: "image" | "video";
}) {
  return (
    <div className="flex flex-col gap-3">
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[92%] rounded-2xl border border-foreground/10 bg-card/70 px-3.5 py-2.5 text-sm shadow-sm backdrop-blur-xl">
              {m.mediaPreview && (
                <div className="mb-2 overflow-hidden rounded-xl border border-foreground/10">
                  {m.mediaKind === "video" ? (
                    <video src={m.mediaPreview} className="max-h-28 w-full object-cover" muted playsInline />
                  ) : (
                    <img src={m.mediaPreview} alt="" className="max-h-28 w-full object-cover" />
                  )}
                </div>
              )}
              {m.prompt && <p className="whitespace-pre-wrap text-foreground/90">{m.prompt}</p>}
            </div>
          </div>
        ) : (
          <div key={m.id} className="flex justify-start">
            <div className="flex w-full max-w-[96%] flex-col gap-2">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-foreground/45">
                <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
                Motio2edit
              </div>

              {m.status && m.status !== "completed" && m.status !== "error" && (
                <PixelBlockProgress
                  mode={m.resultKind === "video" || mode === "video" ? "video" : "image"}
                  statusText={m.statusText || (mode === "video" ? "Generating your video…" : "Generating…")}
                  status={m.status}
                />
              )}

              {m.status === "error" && (
                <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm">
                  {isInsufficientCredits(m.error || m.statusText) ? (
                    <div className="space-y-3">
                      <p className="font-semibold text-red-400">Not enough credits</p>
                      <p className="text-xs leading-relaxed text-red-300/90">
                        This generation needs more credits than your account has right now. Credits were not charged for
                        this failed run.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" className="h-8 rounded-full bg-[#FF6A1A] text-white hover:bg-[#FF7A2E]">
                          <Link to="/pricing">Upgrade / buy credits</Link>
                        </Button>
                        {!isGuest && (
                          <Button asChild size="sm" variant="outline" className="h-8 rounded-full">
                            <Link to="/pricing">View plans</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-red-400">{m.error || m.statusText || "Something went wrong"}</p>
                  )}
                </div>
              )}

              {m.status === "completed" && m.resultUrl && (
                <>
                  <div className="overflow-hidden rounded-2xl border border-foreground/12 bg-card/50 shadow-lg">
                    {m.resultKind === "video" ? (
                      <video src={m.resultUrl} className="max-h-[420px] w-full object-contain" controls playsInline />
                    ) : (
                      <img src={m.resultUrl} alt="Generated" className="max-h-[420px] w-full object-contain" />
                    )}
                    <div className="flex flex-wrap gap-2 border-t border-foreground/10 p-2.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8"
                        onClick={() =>
                          void triggerBrowserDownload(
                            m.resultUrl!,
                            `motio2edit-${Date.now()}.${m.resultKind === "video" ? "mp4" : "png"}`,
                          )
                        }
                      >
                        <Download className="mr-1 h-3.5 w-3.5" /> Download
                      </Button>
                      <Button size="sm" variant="secondary" className="h-8" onClick={() => onContinue(m)}>
                        <Save className="mr-1 h-3.5 w-3.5" /> Continue
                      </Button>
                      {m.prompt && (
                        <Button size="sm" variant="ghost" className="h-8" onClick={() => onReusePrompt(m.prompt!)}>
                          <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reuse prompt
                        </Button>
                      )}
                    </div>
                  </div>
                  {m.resultKind === "image" && (
                    <AssistantNote>
                      Not happy with this result?{" "}
                      <Link
                        to={INSTANT_PHOTOSHOPPER_ROUTE}
                        className="font-semibold underline underline-offset-2"
                        style={{ color: accent }}
                      >
                        Ask Instant Photoshopper.
                      </Link>
                    </AssistantNote>
                  )}
                </>
              )}
            </div>
          </div>
        ),
      )}
      <div ref={endRef} />
    </div>
  );
}
