import { createFileRoute, redirect } from "@tanstack/react-router";
import { HOMEPAGE_TITLE, pageHead, SITE_BRAND_DESCRIPTION } from "@/lib/seo";

/**
 * Site entry: search / first visit lands on Studio.
 * Head tags stay on / for crawlers before the redirect.
 */
export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: HOMEPAGE_TITLE,
      description: SITE_BRAND_DESCRIPTION,
      path: "/",
    }),
  beforeLoad: () => {
    throw redirect({ to: "/studio" });
  },
});
