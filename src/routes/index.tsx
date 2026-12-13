import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead, SITE_BRAND_DESCRIPTION, SITE_NAME } from "@/lib/seo";

/**
 * Site entry: search / first visit always lands on Studio.
 * Pre-login and post-login both go through /studio (auth or editor).
 */
export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${SITE_NAME} — AI Photo & Video Editor`,
      description: SITE_BRAND_DESCRIPTION,
      path: "/",
    }),
  beforeLoad: () => {
    throw redirect({ to: "/studio" });
  },
});
