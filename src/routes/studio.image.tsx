import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import { ArrowRight, Crown, Image as ImageIcon, Layers, Sparkles } from "lucide-react";
import { AdsterraResponsiveBanner } from "@/components/ads/AdsterraBanner";
import { ImageStudioWeeklyCarousel } from "@/components/editor/image/ImageStudioWeeklyCarousel";

export const Route = createFileRoute("/studio/image")({
  head: () => ({
    meta: [
      { title: "Image Studio — MOTIO2EDIT" },
      {
        name: "description",
        content: "Full image editing workspace — edit, enhance, restyle in one editor.",
      },
      { property: "og:title", content: "Image Studio — MOTIO2EDIT" },
    ],
  }),
  component: ImageStudio,
});

/**
 * Child product routes under /studio/image/* — must render via Outlet.
 * NEVER redirect these to /editor (Image Studio).
 */
const CHILD_PRODUCT_PREFIXES = [
  "/studio/image/auto-edit",
  "/studio/image/circle-remove",
  "/studio/image/circle-info",
  "/studio/image/circle-add-discover",
  "/studio/image/multi",
  "/studio/image/filters",
  "/studio/image/filter-editor",
  "/studio/image/age",
  "/studio/image/remove-bg",
  "/studio/image/remove-bg-info",
] as const;

function isChildProductRoute(pathname: string): boolean {
  if (CHILD_PRODUCT_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  if (pathname.startsWith("/studio/image/") && pathname !== "/studio/image") {
    return true;
  }
  return false;
}

function ImageStudio() {
  const { user, profile } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isChild = isChildProductRoute(pathname);
  const admin = isAdminEmail(profile?.email);
  const paid = admin || isPaidPlan(profile?.plan);

  const underImageStudio =
    pathname === "/studio/image" || pathname.startsWith("/studio/image/");

  const openEditor = () => {
    try {
      sessionStorage.setItem("motio2edit-mode", "image");
      sessionStorage.removeItem("motio2edit-preset");
    } catch {
      /* ignore */
    }
    navigate({ to: user ? "/editor" : "/auth", search: user ? undefined : { redirect: "/editor" } });
  };

  useEffect(() => {
    if (isChild) return;
    if (!underImageStudio) return;
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      if (p.startsWith("/studio/image/") && p !== "/studio/image") return;
      if (p !== "/studio/image") return;
    }
    if (!user) return;
    try {
      sessionStorage.setItem("motio2edit-mode", "image");
      sessionStorage.removeItem("motio2edit-preset");
    } catch {
      /* ignore */
    }
    void navigate({ to: "/editor" });
  }, [user, navigate, isChild, underImageStudio]);

  if (isChild) {
    return <Outlet />;
  }

  if (!underImageStudio) {
    return null;
  }

  if (user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
          Opening Image Studio…
        </main>
      </div>
    );
  }

  // Pre-login: simple, comfortable first view + clear sell
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 pb-24 md:pb-12">
        <Link to="/studio" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          {t("studio.allStudios") || "All studios"}
        </Link>

        {!paid ? (
          <div className="mt-4">
            <AdsterraResponsiveBanner placement="studio-image-prelogin" className="mb-3" />
          </div>
        ) : null}

        <div className="relative mt-4 overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-6 shadow-sm backdrop-blur-xl sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/12 via-transparent to-transparent" />
          <div className="relative">
            <div className="inline-flex rounded-2xl bg-primary p-2.5 text-primary-foreground shadow-lg">
              <ImageIcon className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Image <span className="text-primary">Studio</span>
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Describe what you want. Optional photo. Generate — text-to-image from 10 credits.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                <Sparkles className="h-3 w-3 text-primary" />
                Text → Image · 10 credits
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                Edit · 25 credits
              </span>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button size="lg" onClick={openEditor}>
                {t("studio.openEditor") || "Open editor"}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/pricing">
                  <Crown className="mr-1.5 h-4 w-4" />
                  Plans
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-sm font-semibold">Want more power?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Paid plans unlock video, higher limits, and downloads without watermark pressure.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link to="/pricing">Compare plans</Link>
          </Button>
        </div>

        <div className="mt-5">
          <ImageStudioWeeklyCarousel />
        </div>

        {!paid ? (
          <div className="mt-6">
            <AdsterraResponsiveBanner placement="studio-image-prelogin-lower" />
          </div>
        ) : null}

        {paid && (
          <Link
            to="/studio/image/multi"
            className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
          >
            <Layers className="h-5 w-5 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Multi-Image</p>
              <p className="text-xs text-muted-foreground">Blend multiple references into one result</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        )}
      </main>
      <Footer />
    </div>
  );
}
