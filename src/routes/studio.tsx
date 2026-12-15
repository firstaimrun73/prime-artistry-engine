/**
 * /studio — public Studio entry for guests AND signed-in users.
 * Same AiStudioWorkspace for everyone. Generate still requires sign-in.
 * /editor remains a signed-in alias (deep links / legacy).
 */
import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "AI Studio — Motio2edit" },
      {
        name: "description",
        content: "AI Image & Video Studio — upload, describe, generate. Motio2edit.",
      },
      { property: "og:title", content: "AI Studio — Motio2edit" },
    ],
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

  // Brief spinner only while auth is resolving so Header credits don't flash empty
  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  // Guests and signed-in users share the same workspace (no /editor redirect).
  return <AiStudioWorkspace initialMode="image" />;
}
