/**
 * Site entry — premium welcome homepage (pre-login and general visitors).
 * AI Studio remains at /studio. Instant Photoshopper at /instant-photoshopper.
 * Does not load AiStudioWorkspace.
 */
import { createFileRoute } from "@tanstack/react-router";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { WelcomeHome } from "@/components/home/WelcomeHome";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${SITE_NAME} | Instant Photoshopper & AI Studio`,
      description:
        "Get professional photo editing without Photoshop skills, or create images and videos with Motio2edit AI Studio. Upload your photo and tell us what you need.",
      path: "/",
    }),
  component: WelcomeHome,
});
