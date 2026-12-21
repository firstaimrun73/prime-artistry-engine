/**
 * /studio — public Studio entry for guests AND signed-in users.
 * Same AiStudioWorkspace for everyone. Generate still requires sign-in.
 * /editor remains a signed-in alias (deep links / legacy).
 *
 * Does not edit AiStudioWorkspace.tsx — promo banner is a thin overlay only.
 */
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import { Loader2, Aperture, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useEffect, useState } from "react";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/studio")({
  head: () =>
    pageHead({
      title: "AI Studio — Motio2edit",
      description:
        "Create and transform images and videos with Motio2edit AI Studio. Upload, describe your idea, and generate — image and video modes.",
      path: "/studio",
    }),
  component: StudioLayout,
});

function StudioLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/studio") return <Outlet />;
  return <StudioOpen />;
}

function StudioOpen() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [forceOpen, setForceOpen] = useState(false);
  const [hidePromo, setHidePromo] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => setForceOpen(true), 2200);
    return () => window.clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("ips-studio-promo-dismissed") === "1") setHidePromo(true);
    } catch {
      /* ignore */
    }
  }, []);

  const dismissPromo = () => {
    setHidePromo(true);
    try {
      sessionStorage.setItem("ips-studio-promo-dismissed", "1");
    } catch {
      /* ignore */
    }
  };

  if (loading && !forceOpen) {
    return (
      <div
        className={cn(
          "flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-4",
          isDark ? "bg-[#0E0C0A]" : "bg-background",
        )}
      >
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className={cn("text-sm", isDark ? "text-white/50" : "text-muted-foreground")}>
          Opening Studio…
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      <AiStudioWorkspace initialMode="image" />
      {!!user && !hidePromo && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-[max(5.5rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3"
          role="status"
        >
          <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl border border-[#FF6A1A]/40 bg-[#1a120e]/95 px-3 py-2.5 shadow-xl backdrop-blur-md">
            <Aperture className="h-4 w-4 shrink-0 text-[#FF6A1A]" />
            <p className="min-w-0 flex-1 text-xs leading-snug text-white/85">
              <span className="font-semibold text-[#FF6A1A]">Try Instant Photoshopper</span>
              {" — "}human photo editing, not AI generation.
            </p>
            <Link
              to="/instant-photoshopper"
              className="shrink-0 rounded-full bg-[#FF6A1A] px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              Open
            </Link>
            <button
              type="button"
              onClick={dismissPromo}
              className="shrink-0 rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
