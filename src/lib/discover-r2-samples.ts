/**
 * Discover samples from Cloudflare R2 public domain.
 * Bucket path: samples/media_1/* on assets.motio2edit.com
 * Do not invent filenames — only list objects that exist in R2.
 */

export const R2_SAMPLES_BASE =
  "https://assets.motio2edit.com/samples/media_1" as const;

export type DiscoverSample = {
  id: string;
  kind: "image" | "video";
  filename: string;
  url: string;
  title: string;
  category: string;
  prompt?: string;
};

function r2Url(filename: string): string {
  return `${R2_SAMPLES_BASE}/${filename.split("/").map(encodeURIComponent).join("/")}`;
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
    url: r2Url(filename),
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
    url: r2Url(filename),
    title,
    category,
    prompt,
  };
}

/** Curated image samples (generated + trendy). */
export const DISCOVER_IMAGE_SAMPLES: DiscoverSample[] = [
  img("discover-trendy-samples-2-greek-statue.png", "Greek statue", "Trendy", "Classical greek statue in dramatic museum light, cinematic"),
  img("discover-trendy-samples-2-roman-hallway.png", "Roman hallway", "Trendy", "Grand roman marble hallway, soft volumetric light"),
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
  img("23zSaCXyfMNMq4dbMSaeP_cwVRCvKn.png", "Studio sample A", "Studio"),
  img("2UlhyylkrXHVDhBupywL__bvgUzcDc.png", "Studio sample B", "Studio"),
  img("5v9LQTPfIk8R9Nro_3zCj_z4pB85p3.png", "Studio sample C", "Studio"),
  img("6npCpYVkemeq410P1BzG5_wMgMPrYy (1).png", "Studio sample D", "Studio"),
  img("ADEKLxTLhKpQ64FbbXQ5H_9kZhZPBn.png", "Studio sample E", "Studio"),
  img("BR42GSeCSHENHfTntEqrK_QELPqv0J.png", "Studio sample F", "Studio"),
  img("CFQ2yBmD6cHRhmDXNTOe4_CUQ9u1zi.png", "Studio sample G", "Studio"),
  img("KQjdEhB1Am-N3inlBIjuF_hkpZRyIZ.png", "Studio sample H", "Studio"),
  img("L2nrkCWbxC63jRaxaHRY__gGldyhVL.png", "Studio sample I", "Studio"),
  img("O3v1Z2f0-l_dnY8NVA_Oj.jpg", "Photo sample", "Studio"),
  img("OU2qNuBFV2Q35L98ZPr88_l0tMHcfs.png", "Studio sample J", "Studio"),
  img("U4uTF34SjXUY9pOlBlQP__zPwqWTo3.png", "Studio sample K", "Studio"),
  img("UMsI58YJjKNruNjzanREQ_tpFngOSi.png", "Studio sample L", "Studio"),
  img("VHaS995Vgjb5i0ZEcPVEu_gbl7Tzrt.png", "Studio sample M", "Studio"),
  img("Vut9kkdxpknR3uvsKGiiM_F6Df7ajN.png", "Studio sample N", "Studio"),
  img("W_37CxqmPUugai0So25w2_1bcAYuul.png", "Studio sample O", "Studio"),
  img("WiZjTbA9xot-5Kdvk8j3f_xEtFJPAL.png", "Studio sample P", "Studio"),
  img("XSff-nQ1I-KeLKP2ARbUZ_DzWQC1Jm.png", "Studio sample Q", "Studio"),
  img("_qnyHzY2Hw2WZNTCwHOxt_Z4441k2G.png", "Studio sample R", "Studio"),
  img("aoG834P2VYhTlKCM8vo9X_Zx6giB1m.png", "Studio sample S", "Studio"),
  img("eNeujNMyGiOqlm9-Sf4ZL_8nbwmLol.png", "Studio sample T", "Studio"),
  img("fqsdO52GA_LcJadkbjMsD_Ha3ysKgl.png", "Studio sample U", "Studio"),
  img("hnEB1laxUDdVlR1sORSmA_EtTPPuZv.png", "Studio sample V", "Studio"),
  img("kdA90DU2nG1UHbt3J6V04_7eDR7PCB.png", "Studio sample W", "Studio"),
  img("m49dj9mOFjD5gW6rdfJLX_AHDHNVsv.png", "Studio sample X", "Studio"),
  img("peaoxDAo54_7CtFWjU_gS_8Ws3r2pX.png", "Studio sample Y", "Studio"),
  img("qww643Tqm1VuHjh3xxXw__R2wDj70c.png", "Studio sample Z", "Studio"),
  img("rNUyWEBASDRYYN5YXOke7_8RgFNgZu.png", "Portrait concept", "Studio"),
  img("rYOQAT5nRO-brXt58Tcj9_TAsJxLmU.png", "Studio sample AA", "Studio"),
  img("rr593fMOlg4sLgZAJkFIS_J7h1exsW.png", "Studio sample AB", "Studio"),
];

/** Curated video samples. */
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
