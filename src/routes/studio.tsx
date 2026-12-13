import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import {
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Video,
  Crown,
} from "lucide-react";

const FIRST_VISIT_KEY = "motio2edit-studio-first-visit-seen";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Studio — Motio2edit" },
      {
        name: "description",
        content: "Open Studio in Motio2edit — Image and Video in one place.",
      },
      { property: "og:title", content: "Studio — Motio2edit" },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  component: StudioLayout,
});

/**
 * /studio opens unified Studio (Image | Video).
 * Child routes under /studio/* still render via Outlet.
 * First visit (pre + post login): short comfortable intro once, then editor.
 */
function StudioLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/studio") return <Outlet />;
  return <StudioOpen />;
}

function hasSeenFirstVisit(): boolean {
  try {
    return localStorage.getItem(FIRST_VISIT_KEY) === "1";
  } catch {
    return false;
  }
}

function markFirstVisitSeen() {
  try {
    localStorage.setItem(FIRST_VISIT_KEY, "1");
  } catch {
    /* ignore */
  }
}

function StudioOpen() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const [showIntro, setShowIntro] = useState<boolean | null>(null);

  const admin = isAdminEmail(profile?.email);
  const paid = admin || isPaidPlan(profile?.plan);

  useEffect(() => {
    if (loading) return;
    // First visit only — both pre-login and post-login
    if (!hasSeenFirstVisit()) {
      setShowIntro(true);
      return;
    }
    setShowIntro(false);
    openEditor(user ? "image" : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user]);

  const openEditor = (mode: "image" | "video" | null) => {
    try {
      if (mode) sessionStorage.setItem("motio2edit-mode", mode);
      else sessionStorage.setItem("motio2edit-mode", "image");
      sessionStorage.removeItem("motio2edit-preset");
    } catch {
      /* ignore */
    }
    markFirstVisitSeen();
    if (user) {
      void navigate({ to: "/editor" });
      return;
    }
    void navigate({
      to: "/auth",
      search: { redirect: "/editor", mode: "signin" as const },
    });
  };

  const continueToStudio = (mode: "image" | "video" = "image") => {
    markFirstVisitSeen();
    setShowIntro(false);
    openEditor(mode);
  };

  if (loading || showIntro === null) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-background">
        <Header />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 pb-24">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">Opening Studio…</p>
        </main>
      </div>
    );
  }

  // Returning visits: brief loader while redirecting
  if (!showIntro) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-background">
        <Header />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 pb-24">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">Opening Studio…</p>
        </main>
      </div>
    );
  }

  // First visit — comfortable, simple, sell without pressure
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <Header />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-8 pb-28 md:pb-12">
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/90 p-6 shadow-sm backdrop-blur-xl sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
          <div className="relative">
            <div className="inline-flex rounded-2xl bg-primary p-2.5 text-primary-foreground shadow-lg">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome to <span className="text-primary">Studio</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {user
                ? "Create images or video in one place. Pick a mode and start — this tip only shows once."
                : "Sign in once, then create images or video. This intro only shows on your first visit."}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3">
          <button
            type="button"
            onClick={() => continueToStudio("image")}
            className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 text-left transition hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
              <ImageIcon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Image Studio</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Text → image from 10 credits · edit from 25
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => continueToStudio("video")}
            className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 text-left transition hover:border-[#DC143C]/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC143C]/35"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DC143C]/12 text-[#DC143C]">
              <Video className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Video Studio</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {paid ? "Generate video in Studio" : "Paid plans — upgrade to unlock"}
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </div>

        {!paid && (
          <div className="mt-5 rounded-2xl border border-primary/25 bg-primary/5 p-4">
            <div className="flex items-start gap-3">
              <Crown className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Go further with a plan</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  More credits, video, higher quality, and no ads. Simple monthly or yearly.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/pricing">
                    View plans
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col items-center gap-2">
          <Button
            size="lg"
            className="w-full max-w-xs"
            onClick={() => continueToStudio("image")}
          >
            {user ? "Open Image Studio" : "Sign in & open Studio"}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => continueToStudio("image")}
          >
            Skip intro
          </button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
