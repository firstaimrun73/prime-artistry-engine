import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Header } from "@/components/Header";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Studio — Motio2edit" },
      {
        name: "description",
        content:
          "Open Image Studio and create with Motio2edit. Switch to Video inside the workspace.",
      },
      { property: "og:title", content: "Studio — Motio2edit" },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  component: StudioLayout,
});

/**
 * Studio entry: open the Image generation workspace directly.
 * No intermediate tool-selection screen (Image / Circle / Video / Music).
 * Child routes under /studio/* still render via Outlet.
 */
function StudioLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (pathname !== "/studio") return;
    if (loading) return;
    try {
      sessionStorage.setItem("motio2edit-mode", "image");
      sessionStorage.removeItem("motio2edit-preset");
    } catch {
      /* ignore */
    }
    if (user) {
      void navigate({ to: "/editor", replace: true });
    } else {
      void navigate({ to: "/studio/image", replace: true });
    }
  }, [pathname, user, loading, navigate]);

  if (pathname !== "/studio") return <Outlet />;

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background">
      <Header />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4">
        <div className="h-8 w-8 animate-pulse rounded-full bg-primary/30" aria-hidden />
        <p className="text-sm text-muted-foreground">Opening Studio…</p>
      </div>
    </div>
  );
}
