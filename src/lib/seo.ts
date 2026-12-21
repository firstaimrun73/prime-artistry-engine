/** Shared SEO helpers — brand is always Motio2edit (never Motion2Edit / Motion2Ai). */

/** Primary production host — apex motio2edit.com 308-redirects here in Vercel. */
export const SITE_URL = "https://www.motio2edit.com";
export const SITE_NAME = "Motio2edit";

/** Brand description for Organization / WebSite schema and default OG. */
export const SITE_BRAND_DESCRIPTION =
  "Motio2edit offers Instant Photoshopper — professional human photo editing — and AI Studio for AI image and video creation. Upload a photo and tell us what you need, or create with AI.";

export const DEFAULT_OG_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/1IssfTbY1iUB1etzG4012PVyW3P2/social-images/social-1781815143053-file_0000000030e0720789c4ed52cd0751aa.webp";

export type PageSeoInput = {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: "website" | "article";
  /** When true: noindex,follow — page stays crawlable for links but is not a ranking target. */
  noindex?: boolean;
};

/** TanStack Router `head()` meta + link fragments for a public page. */
export function pageHead(input: PageSeoInput) {
  const url = input.path
    ? `${SITE_URL}${input.path.startsWith("/") ? input.path : `/${input.path}`}`
    : SITE_URL;
  const image = input.image || DEFAULT_OG_IMAGE;
  // Prefer noindex,follow so equity can still flow; never block Googlebot in robots.txt for these.
  const robots = input.noindex
    ? "noindex, follow"
    : "index, follow, max-image-preview:large";
  return {
    meta: [
      { title: input.title },
      { name: "description", content: input.description },
      { name: "robots", content: robots },
      { property: "og:title", content: input.title },
      { property: "og:description", content: input.description },
      { property: "og:type", content: input.type || "website" },
      { property: "og:url", content: url },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:image", content: image },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: input.title },
      { name: "twitter:description", content: input.description },
      { name: "twitter:image", content: image },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.ico`,
    description: SITE_BRAND_DESCRIPTION,
    sameAs: [] as string[],
  };
}

/** WebSite schema without SearchAction (avoids outdated sitelinks-searchbox patterns). */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_BRAND_DESCRIPTION,
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };
}

export function softwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    description: SITE_BRAND_DESCRIPTION,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description:
        "Free Instant Photoshopper standard queue and free AI Studio starter credits; paid options available",
    },
  };
}

/** Optional ItemList of the two primary public services (homepage). */
export function primaryServicesJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Motio2edit primary services",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Instant Photoshopper",
        url: `${SITE_URL}/instant-photoshopper`,
        description:
          "Professional online photo editing by human Photoshoppers. Restore old photos, remove objects, change backgrounds — free standard queue or paid priority.",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "AI Studio",
        url: `${SITE_URL}/studio`,
        description: "AI-powered image and video creation and transformation in Motio2edit Studio.",
      },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path}`,
    })),
  };
}

export function faqPageJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export const INSTANT_PHOTOSHOPPER_FAQS: { q: string; a: string }[] = [
  {
    q: "What is Instant Photoshopper?",
    a: "Instant Photoshopper is Motio2edit's professional human photo-editing service. Real Photoshop professionals restore, retouch, and refine your photos based on your instructions. It is not automated AI image generation.",
  },
  {
    q: "What photo edits can I request?",
    a: "Common requests include restoring old or damaged photos, removing unwanted objects or people, changing or cleaning backgrounds, portrait retouching, and product photo cleanup. Describe any custom edit in plain language.",
  },
  {
    q: "Is Instant Photoshopper free?",
    a: "Yes — you can submit on the free standard queue. It is slower and accepted according to capacity, with no under-30-minute delivery target. Optional paid priority and express options are available inside the request form.",
  },
  {
    q: "Do I need a Motio2edit account?",
    a: "Guests can submit with a name and email. Signed-in users can track requests more easily. Paid jobs still require verified PayPal payment before work starts.",
  },
  {
    q: "How is this different from AI Studio?",
    a: "AI Studio creates and transforms images and videos with AI. Instant Photoshopper is a human Photoshop service for careful manual edits on your existing photographs.",
  },
];

/** Service schema for /instant-photoshopper (Google rich results friendly). */
export function instantPhotoshopperServiceJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Instant Photoshopper",
    serviceType: "Professional photo editing",
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    areaServed: "Worldwide",
    url: `${SITE_URL}/instant-photoshopper`,
    description:
      "Professional human photo editing online. Restore old photos, remove objects, change backgrounds, and retouch portraits. Free standard queue or paid priority.",
    isRelatedTo: {
      "@type": "SoftwareApplication",
      name: "Motio2edit AI Studio",
      url: `${SITE_URL}/studio`,
    },
    offers: [
      {
        "@type": "Offer",
        name: "Standard queue",
        price: "0",
        priceCurrency: "USD",
        description: "Free standard queue. Slower; no under-30-minute delivery target.",
      },
      {
        "@type": "Offer",
        name: "Priority photo editing",
        price: "4.99",
        priceCurrency: "USD",
        description: "From $4.99 per photo after verified payment. Final quote shown before PayPal.",
      },
    ],
  };
}

export function articleJsonLd(input: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    url: `${SITE_URL}${input.path}`,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    datePublished: input.datePublished || "2026-11-02",
    dateModified: input.dateModified || input.datePublished || "2026-11-02",
    mainEntityOfPage: `${SITE_URL}${input.path}`,
  };
}

/**
 * Public sitemap paths — primary services first.
 * Exclude account, admin, checkout, and noindex utility pages.
 */
export const SITEMAP_PATHS: { path: string; changefreq: "weekly" | "monthly"; priority: string }[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/instant-photoshopper", changefreq: "weekly", priority: "0.95" },
  { path: "/studio", changefreq: "weekly", priority: "0.95" },
  { path: "/pricing", changefreq: "weekly", priority: "0.8" },
  { path: "/about", changefreq: "monthly", priority: "0.6" },
  { path: "/support", changefreq: "monthly", priority: "0.55" },
  { path: "/privacy", changefreq: "monthly", priority: "0.4" },
  { path: "/terms", changefreq: "monthly", priority: "0.4" },
  { path: "/trust", changefreq: "monthly", priority: "0.4" },
  { path: "/security", changefreq: "monthly", priority: "0.4" },
  // Secondary marketing / guides kept indexable but lower priority (sitelink demotion)
  { path: "/faq", changefreq: "monthly", priority: "0.35" },
  { path: "/features", changefreq: "monthly", priority: "0.3" },
  { path: "/learn", changefreq: "monthly", priority: "0.35" },
  { path: "/learn/ai-photo-restoration", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/improve-old-photos", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/ai-image-upscaling", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/remove-objects-from-photos", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/circle-to-edit", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/ai-vs-traditional-editing", changefreq: "monthly", priority: "0.3" },
  { path: "/learn/ai-video-editing", changefreq: "monthly", priority: "0.3" },
];
