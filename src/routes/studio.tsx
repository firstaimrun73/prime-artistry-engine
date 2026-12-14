/**
 * /studio — public Studio entry.
 * Guests see the full unified AI Studio (same design as signed-in).
 * Generate / paid actions still require sign-in.
 */
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { AiStudioWorkspace } from "@/components/studio/AiStudioWorkspace";
import { Loader2 } from "lucide-react";
import { pageHead, SITE_BRAND_DESCRIPTION } from "@/lib/seo";

export const Route = createFileRoute("/studio")({
  head: () =>
    pageHead({
      title: "AI Studio — Motio2edit",
      description: SITE_BRAND_DESCRIPTION,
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
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (user) {
      void navigate({ to: "/editor" });
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] px-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" aria-hidden />
        <p className="text-sm text-white/50">Opening Studio…</p>
      </div>
    );
  }

  return <AiStudioWorkspace initialMode="image" />;
}
