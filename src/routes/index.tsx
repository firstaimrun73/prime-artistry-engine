import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { FloatingLanguageButton } from "@/components/FloatingLanguageButton";
import { useAuth } from "@/lib/auth";
import { SignedInHomeBody } from "@/components/home/SignedInHomeBody";
import { ChristmasOfferBanner } from "@/components/christmas/ChristmasOfferBanner";
import { UaSuggestBanner } from "@/components/ua-restore/UaSuggestBanner";
import { pageHead, SITE_BRAND_DESCRIPTION, SITE_NAME } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${SITE_NAME} — AI Photo & Video Editor`,
      description: SITE_BRAND_DESCRIPTION,
      path: "/",
    }),
  component: HomePage,
});

/**
 * Single shared homepage for signed-out and signed-in visitors.
 * Same layout and media for everyone. Login only unlocks protected tools;
 * it never removes galleries, samples, or promotional sections.
 * Ads remain free-plan only (handled inside SignedInHomeBody).
 * Private data (credits, history) is never rendered for guests.
 * UA visitors may see a soft suggest banner (never a hard redirect).
 */
function HomePage() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <UaSuggestBanner />
      <ChristmasOfferBanner />
      <SignedInHomeBody />
      <Footer />
      <FloatingLanguageButton />
    </div>
  );
}
