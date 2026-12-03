/**
 * Ukrainian photo restore experience — dedicated landing.
 * Guest-first. Does not alter the main Motio2edit homepage.
 */
import { createFileRoute } from "@tanstack/react-router";
import { UaRestoreLanding } from "@/components/ua-restore/UaRestoreLanding";
import { UA_COPY } from "@/lib/ua-restore/ua-copy";
import { SITE_NAME } from "@/lib/seo";

type UaSearch = {
  token?: string;
  paid?: string;
  cancel?: string;
};

export const Route = createFileRoute("/ua/vidnovyty")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): UaSearch => ({
    token: typeof search.token === "string" ? search.token : undefined,
    paid: typeof search.paid === "string" ? search.paid : undefined,
    cancel: typeof search.cancel === "string" ? search.cancel : undefined,
  }),
  head: () => ({
    meta: [
      { title: `${UA_COPY.headline} — ${SITE_NAME}` },
      { name: "description", content: UA_COPY.subtext },
      { property: "og:title", content: `${UA_COPY.headline} — ${SITE_NAME}` },
      { property: "og:description", content: UA_COPY.subtext },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: UaRestoreLanding,
});
