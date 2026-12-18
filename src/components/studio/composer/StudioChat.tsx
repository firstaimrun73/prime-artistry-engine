import { Link } from "@tanstack/react-router";
import { Download, Loader2, RotateCcw, Save, Sparkles } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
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

function StageProgress({ accent, statusText }: { accent: string; statusText: string }) {
  return (
    <div className="rounded-2xl border border-foreground/12 bg-card/60 p-3 shadow-md backdrop-blur-xl" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ backgroundColor: accent }}>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{statusText}</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full w-2/3 animate-pulse rounded-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
      </div>
    </div>
  );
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
}: {
  messages: StudioMessage[];
  accent: string;
  isGuest: boolean;
  endRef: RefObject<HTMLDivElement | null>;
  onContinue: (m: StudioMessage) => void;
  onReusePrompt: (prompt: string) => void;
}) {
  if (messages.length === 0) {
    return (
      <div className="space-y-2">
        <div className="rounded-2xl border border-dashed border-foreground/20 bg-foreground/[0.03] px-4 py-4 text-center text-sm text-foreground/55">
          Describe an image or video, or upload a reference to begin.
        </div>
        {isGuest && (
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: accent }}>
              <Sparkles className="h-3 w-3" aria-hidden />
            </span>
            <AssistantNote>
              Have a photo that needs a quick fix?{" "}
              <Link to={INSTANT_PHOTOSHOPPER_ROUTE} className="font-semibold underline underline-offset-2" style={{ color: accent }}>
                Ask Instant Photoshopper
              </Link>
              .
            </AssistantNote>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[85%] space-y-2 rounded-2xl border border-foreground/12 bg-foreground/5 p-3 text-right">
              {m.mediaPreview &&
                (m.mediaKind === "video" ? (
                  <video src={m.mediaPreview} className="max-h-40 w-full rounded-xl object-contain" controls muted playsInline />
                ) : (
                  <img src={m.mediaPreview} alt="" className="max-h-40 w-full rounded-xl object-contain" />
                ))}
              {m.prompt && <p className="whitespace-pre-wrap break-words text-sm">{m.prompt}</p>}
            </div>
          </div>
        ) : (
          <div key={m.id} className="flex justify-start">
            <div className="w-full max-w-[92%] space-y-2">
              {m.status && m.status !== "completed" && m.status !== "error" && (
                <StageProgress accent={accent} statusText={m.statusText || "Working…"} />
              )}
              {m.status === "error" && (
                <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
                  {m.error || m.statusText}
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
                          void triggerBrowserDownload(m.resultUrl!, `motio2edit-${Date.now()}.${m.resultKind === "video" ? "mp4" : "png"}`)
                        }
                      >
                        <Download className="mr-1 h-3.5 w-3.5" /> Download
                      </Button>
                      <Button size="sm" variant="secondary" className="h-8" onClick={() => onContinue(m)}>
                        <Save className="mr-1 h-3.5 w-3.5" /> Continue
                      </Button>
                      {/* Fills the prompt box only. Generate is the sole trigger. */}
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
                      <Link to={INSTANT_PHOTOSHOPPER_ROUTE} className="font-semibold underline underline-offset-2" style={{ color: accent }}>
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