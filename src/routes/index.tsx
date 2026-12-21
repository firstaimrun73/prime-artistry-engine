/**
 * Site entry:
 * - Guests → premium WelcomeHome (Instant Photoshopper + AI Studio)
 * - Signed-in users → AI Studio (not the marketing homepage)
 */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { WelcomeHome } from "@/components/home/WelcomeHome";
import { useAuth } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${SITE_NAME} | Instant Photoshopper & AI Studio`,
      description:
        "Get professional photo editing without Photoshop skills, or create images and videos with Motio2edit AI Studio. Upload your photo and tell us what you need.",
      path: "/",
    }),
  component: HomeEntry,
});

function HomeEntry() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      window.location.replace("/studio");
    }
  }, [loading, user]);

  if (loading || user) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0C0A] text-[#F5F1EC]">
        <Loader2 className="h-7 w-7 animate-spin text-[#FF6A1A]" />
        <p className="text-sm text-white/50">{user ? "Opening your Studio…" : "Loading…"}</p>
      </div>
    );
  }

  return <WelcomeHome />;
}
