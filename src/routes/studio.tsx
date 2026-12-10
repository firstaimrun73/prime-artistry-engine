import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Header } from "@/components/Header";
import { useAuth } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Image Studio — Motio2edit" },
      {
        name: "description",
        content: "Open Image Studio in Motio2edit — upload, describe, and generate.",
      },
      { property: "og:title", content: "Image Studio — Motio2edit" },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  component: StudioLayout,
});

/**
 * /studio is no longer a 4-tool launcher.
 * Discover already lists Image, Circle, Video, Music.
 * Bottom-nav Studio opens Image Studio directly (same backend /editor).
 * Child routes under /studio/* still render via Outlet.
 */
function StudioLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/studio") return <Outlet />;
  return <StudioOpenImageStudio />;
}

function StudioOpenImageStudio() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    try {
      sessionStorage.setItem("motio2edit-mode", "image");
      sessionStorage.removeItem("motio2edit-preset");
    } catch {
      /* ignore */
    }
    if (user) {
      void navigate({ to: "/editor" });
      return;
    }
    void navigate({
      to: "/auth",
      search: { redirect: "/editor", mode: "signin" as const },
    });
  }, [user, loading, navigate]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <Header />
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 pb-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-sm text-muted-foreground">Opening Image Studio…</p>
      </main>
    </div>
  );
}
