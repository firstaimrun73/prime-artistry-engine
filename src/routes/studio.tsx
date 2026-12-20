/**
 * /studio — public Studio entry for guests AND signed-in users.
 * Same AiStudioWorkspace for everyone. Generate still requires sign-in.
 * /editor remains a signed-in alias (deep links / legacy).
 */
import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import { Loader2 } from "lucide-react";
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
  const { loading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [forceOpen, setForceOpen] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => setForceOpen(true), 2200);
    return () => window.clearTimeout(t);
  }, [loading]);

  if (loading && !forceOpen) {
    return (
      <div
        className={cn(
          "flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-4",
          isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
        )}
      >
        <Loader2 className="h-6 w-6 animate-spin text-[#FF6A1A]" />
        <p className="text-sm opacity-70">Opening Studio…</p>
      </div>
    );
  }

  return <AiStudioWorkspace />;
}
