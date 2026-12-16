/**
 * Discover samples from Cloudflare R2 public domain (assets.motio2edit.com).
 * Official uploads (user-provided) are listed first and power Discover + AI Studio.
 * Legacy samples/media_1 assets remain available after the official set.
 */

export const R2_ASSETS_HOST = "https://assets.motio2edit.com" as const;
export const R2_UPLOADS_BASE = `${R2_ASSETS_HOST}/uploads` as const;
export const R2_SAMPLES_BASE = `${R2_ASSETS_HOST}/samples/media_1` as const;

export type DiscoverSample = {
  id: string;
  kind: "image" | "video";
  filename: string;
  url: string;
  title: string;
  category: string;
  prompt?: string;
};

function encodePath(filename: string): string {
  return filename.split("/").map(encodeURIComponent).join("/");
}

function uploadUrl(filename: string): string {
  return `${R2_UPLOADS_BASE}/${encodePath(filename)}`;
}

function sampleUrl(filename: string): string {
  return `${R2_SAMPLES_BASE}/${encodePath(filename)}`;
}

function uploadImg(
  filename: string,
  title: string,
  category: string,
  prompt?: string,
): DiscoverSample {
  return {
    id: `img-upload-${filename}`,
    kind: "image",
    filename,
    url: uploadUrl(filename),
    title,
    category,
    prompt,
  };
}

function img(
  filename: string,
  title: string,
  category: string,
  prompt?: string,
): DiscoverSample {
  return {
    id: `img-${filename}`,
    kind: "image",
    filename,
    url: sampleUrl(filename),
    title,
    category,
    prompt,
  };
}

function vid(
  filename: string,
  title: string,
  category: string,
  prompt?: string,
): DiscoverSample {
  return {
    id: `vid-${filename}`,
    kind: "video",
    filename,
    url: sampleUrl(filename),
    title,
    category,
    prompt,
  };
}

/**
 * Official Discover library (exact R2 upload paths provided by product).
 * These must load from assets.motio2edit.com/uploads/ — do not rename files.
 */
export const OFFICIAL_DISCOVER_IMAGE_SAMPLES: DiscoverSample[] = [
  uploadImg(
    "1QIjLAfBPey98Q7iu-YQc_4DJYMdsA.png",
    "Studio concept",
    "Official",
    "Cinematic creative concept, high detail, premium studio lighting",
  ),
  uploadImg(
    "discover-images-astronaut-nebula.png",
    "Astronaut Nebula",
    "Official",
    "Astronaut floating near a colorful nebula, cinematic sci-fi, high detail",
  ),
  uploadImg(
    "discover-images-cyberpunk-city.png",
    "Cyberpunk City",
    "Official",
    "Cyberpunk city at night, neon lights, rain reflections, cinematic wide shot",
  ),
  uploadImg(
    "discover-images-fantasy-dragon.png",
    "Fantasy Dragon",
    "Official",
    "Epic fantasy dragon in dramatic light, detailed scales, cinematic atmosphere",
  ),
  uploadImg(
    "paper-cut-dreamscape.png",
    "Paper Cut Dreamscape",
    "Official",
    "Paper-cut art dreamscape, layered paper craft style, soft pastel light",
  ),
  uploadImg(
    "unique-discover-images-crayon-animals.png",
    "Crayon Animals",
    "Official",
    "Whimsical crayon-drawn animals, playful texture, vibrant colors",
  ),
  uploadImg(
    "unique-discover-images-food-plate.png",
    "Food Plate",
    "Official",
    "Gourmet food plate, professional food photography, soft studio light",
  ),
  uploadImg(
    "unique-discover-images-terrarium-world.png",
    "Terrarium World",
    "Official",
    "Miniature terrarium world, lush greenery, magical atmosphere, high detail",
  ),
];

/** Legacy curated image samples under samples/media_1 (kept for depth). */
export const LEGACY_DISCOVER_IMAGE_SAMPLES: DiscoverSample[] = [
  img("discover-trendy-samples-2-greek-statue.png", "Greek statue", "Trendy", "Classical greek statue in dramatic museum light, cinematic"),
  img("discover-trendy-samples-2-skyscraper-sunset.png", "Skyscraper sunset", "Trendy", "City skyscrapers at golden hour sunset, cinematic wide shot"),
  img("discover-trendy-samples-3-ancient-war.png", "Ancient war", "Trendy", "Epic ancient battlefield, dramatic clouds, cinematic"),
  img("discover-trendy-samples-3-italian-street-sorrow.png", "Italian street", "Trendy", "Quiet italian street, melancholic atmosphere, film still"),
  img("discover-trendy-samples-3-world-beneath-giant.png", "World beneath giant", "Trendy", "Tiny city beneath a colossal figure, surreal scale"),
  img("discover-trendy-samples-4-boat-bridge-lost-ship.png", "Lost ship", "Trendy", "Mysterious ship near a bridge in fog, cinematic"),
  img("discover-trendy-samples-4-waiting-ancestors.png", "Waiting ancestors", "Trendy", "Ancestral figures waiting in mist, emotional portrait"),
  img("discover-trendy-samples-5-devil-controls-world.png", "Devil controls world", "Trendy", "Surreal dark fantasy, devil silhouette over globe"),
  img("discover-trendy-samples-5-wedding-cards-bouquet.png", "Wedding bouquet", "Trendy", "Elegant wedding cards and floral bouquet, soft light"),
  img("discover-trendy-samples-6-family-photo-frame.png", "Family photo frame", "Trendy", "Warm family portrait in ornate frame, soft studio light"),
  img("discover-trendy-samples-6-late-sleep.png", "Late sleep", "Trendy", "Person sleeping late, cozy room, morning light"),
  img("discover-trendy-samples-6-socrates-edge.png", "Socrates edge", "Trendy", "Philosophical portrait of Socrates at a cliff edge"),
  img("discover-trendy-samples-cyberpunk-neon.png", "Cyberpunk neon", "Trendy", "Cyberpunk city neon night, rain reflections"),
  img("discover-trendy-samples-star-rocket.png", "Star rocket", "Trendy", "Rocket launching toward stars, cinematic sky"),
  img("gta-style-trend-night-chase.png", "Night chase", "Trend", "GTA-style night chase, neon streets, cinematic"),
  img("gta-style-trend-vice-beach.png", "Vice beach", "Trend", "GTA-style vice beach sunset, retro palette"),
  img("video-style_cinematic.png", "Cinematic still", "Studio", "Cinematic still frame, film grain, dramatic light"),
];

/** Official first, then legacy — single source for Discover page + AI Studio. */
export const DISCOVER_IMAGE_SAMPLES: DiscoverSample[] = [
  ...OFFICIAL_DISCOVER_IMAGE_SAMPLES,
  ...LEGACY_DISCOVER_IMAGE_SAMPLES,
];

/** Curated video samples (R2 samples/media_1). */
export const DISCOVER_VIDEO_SAMPLES: DiscoverSample[] = [
  vid("Alone-sail_standard.mp4", "Alone sail", "Cinematic", "Lone sailboat on open sea, cinematic motion"),
  vid("An-life-on-another-planet_premium.mp4", "Another planet", "Premium", "Life on another planet, premium cinematic motion"),
  vid("olympus-burning-warrior.mp4", "Olympus warrior", "Epic", "Burning olympus warrior, epic cinematic"),
  vid("santa-crystal-ad.mp4", "Santa crystal", "Holiday", "Festive santa crystal advertisement style"),
  vid("sinbad-stormy-sea-watermarked.mp4", "Sinbad storm", "Adventure", "Sinbad on a stormy sea, adventure cinematic"),
  vid("astronaut-blackhole-watermarked.mp4", "Astronaut blackhole", "Sci-fi", "Astronaut near a black hole, sci-fi motion"),
  vid("YrpCjdm11gyt4DxE8HqAA_alligator.mp4", "Alligator close-up", "Wildlife"),
  vid("x5PB6Pk04fRLWldKrMvy7_alligator.mp4", "Alligator scene", "Wildlife"),
  vid("03WbH0Y3OIrcX1pgggqSB_minimax-h3.mp4", "Motion study A", "Studio"),
  vid("_j72BerslxzDovDxp7ELv_minimax-h3.mp4", "Motion study B", "Studio"),
  vid("0_CQiNyLq4s49SPqCnMdq_output.mp4", "Output reel A", "Studio"),
  vid("1fQ9KyTIZExyNSvvGKBky_output.mp4", "Output reel B", "Studio"),
  vid("2eX8iqxgfo2NO1l1_dZLv_output.mp4", "Output reel C", "Studio"),
  vid("3ABL-fk-qx80oeumDN-7q_Y1CoB9kv.mp4", "Motion study C", "Studio"),
  vid("3UjzKSnZ6IztHZYz2WsPq_VTsJBEF3.mp4", "Motion study D", "Studio"),
  vid("3gDdEQVhRexeygNtiMvGG_VTRtGvo7.mp4", "Motion study E", "Studio"),
  vid("brA1rW-EtsIvmGDU8EMnq_uf0mS6DL.mp4", "Motion study F", "Studio"),
];

export function getDiscoverImageSamples(): DiscoverSample[] {
  return DISCOVER_IMAGE_SAMPLES;
}

export function getDiscoverVideoSamples(): DiscoverSample[] {
  return DISCOVER_VIDEO_SAMPLES;
}

/** Official set only — useful for compact AI Studio strip. */
export function getOfficialDiscoverImageSamples(): DiscoverSample[] {
  return OFFICIAL_DISCOVER_IMAGE_SAMPLES;
}
