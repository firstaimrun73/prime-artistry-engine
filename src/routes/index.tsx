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
      title: `${SITE_NAME} — Professional Photo Editing & AI Studio`,
      description:
        "Professional human photo editing with Instant Photoshopper, plus AI Studio for image and video creation. Submit photos as a guest or sign in.",
      path: "/",
    }),
  component: WelcomeHome,
});
