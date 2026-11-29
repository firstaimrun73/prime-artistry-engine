/**
 * Discovery feed: mixed aspect grid — same media catalog before and after login.
 * Guests: stills-first preview; Load more opens sign-in.
 * Signed-in: full feed + progressive Load more (never a stripped homepage).
 * Videos defer src until play for guests only.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  getImagineOnlySamples,
  getVideoOnlySamples,
  getAllDiscoverSamples,
  type R2Sample,
} from "@/lib/r2-catalog";
import {
  getAccount2SignedInVideos,
  getAccount2SignedInImages,
} from "@/lib/r2-account2-samples";
import { GalleryMediaCard } from "@/components/home/GalleryMediaCard";
import { DiscoveryMediaViewer } from "@/components/home/DiscoveryMediaViewer";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type TabId = "all" | "img" | "video";

const TABS: { id: TabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "img", label: "Images" },
  { id: "video", label: "Videos" },
];

function normalizeAr(ar: string): string {
  return (ar || "1:1").replace(/\s/g, "");
}

function titleKey(s: R2Sample): string {
  return (s.title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function dedupe(samples: R2Sample[]): R2Sample[] {
  const seenUrl = new Set<string>();
  const seenTitleMedia = new Set<string>();
  const out: R2Sample[] = [];
  for (const s of samples) {
    if (!s.active) continue;
    if (seenUrl.has(s.url)) continue;
    seenUrl.add(s.url);
    const tk = titleKey(s);
    const media = s.format === "MP4" || s.url.endsWith(".mp4") ? "v" : "i";
    if (tk) {
      const pairKey = `${tk}`;
      const full = `${pairKey}|${media}`;
      if (seenTitleMedia.has(full)) continue;
      seenTitleMedia.add(full);
      const other = media === "v" ? "i" : "v";
      if (seenTitleMedia.has(`${pairKey}|${other}`)) continue;
    }
    out.push(s);
  }
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

function buildFeed(pool: R2Sample[]): R2Sample[] {
  const isWide = (s: R2Sample) => {
    const ar = normalizeAr(s.aspectRatio);
    if (ar === "16:9" || ar === "21:9") return true;
    const m = /^(\d+):(\d+)$/.exec(ar);
    if (!m) return false;
    return Number(m[1]) / Number(m[2]) >= 1.35;
  };
  const isShort = (s: R2Sample) => normalizeAr(s.aspectRatio) === "9:16";

  const shorts = pool.filter(isShort);
  const wides = pool.filter(isWide);
  const mids = pool.filter((s) => !isShort(s) && !isWide(s));

  const out: R2Sample[] = [];
  let si = 0;
  let mi = 0;
  let wi = 0;
  while (si < shorts.length || mi < mids.length || wi < wides.length) {
    for (let n = 0; n < 2 && si < shorts.length; n++, si++) out.push(shorts[si]);
    for (let n = 0; n < 2 && mi < mids.length; n++, mi++) out.push(mids[mi]);
    if (wi < wides.length) out.push(wides[wi++]);
  }
  return out;
}

export function VisualDiscoveryGallery() {
  const { user } = useAuth();
  /** Same rich media for everyone; guests are capped until sign-in. */
  const guestPreview = 12;
  const signedInPage = 36;
  const [tab, setTab] = useState<TabId>("all");
  const [viewer, setViewer] = useState<R2Sample | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  // Auth loads async — do not lock signed-in users to the guest initial count.
  const [visibleCount, setVisibleCount] = useState(guestPreview);

  useEffect(() => {
    if (user) {
      setVisibleCount((c) => Math.max(c, signedInPage));
    } else {
      setVisibleCount(guestPreview);
    }
  }, [user]);

  const account2Videos = useMemo(() => getAccount2SignedInVideos(), []);
  const account2Images = useMemo(() => getAccount2SignedInImages(), []);
  const images = useMemo(
    () => dedupe([...account2Images, ...getImagineOnlySamples()]),
    [account2Images],
  );
  const videosOnly = useMemo(
    () => dedupe([...account2Videos, ...getVideoOnlySamples()]),
    [account2Videos],
  );
  const all = useMemo(
    () => dedupe([...account2Videos, ...account2Images, ...getAllDiscoverSamples()]),
    [account2Videos, account2Images],
  );

  // Same catalog for guests and signed-in. Guests: stills-first + a few videos (lighter).
  // Signed-in: full discovery feed (all images + videos) — never a stripped "workspace only" view.
  const pool = useMemo(() => {
    if (tab === "img") return images;
    if (tab === "video") return user ? videosOnly : videosOnly.slice(0, 6);
    if (!user) {
      const stills = images.slice(0, 16);
      const fewVids = videosOnly.slice(0, 4);
      return dedupe([...stills, ...fewVids]);
    }
    return all;
  }, [tab, images, videosOnly, all, user]);
  const feed = useMemo(() => buildFeed(pool), [pool]);

  // Guests: fixed short preview (no progressive load of more media).
  const effectiveCap = user ? feed.length : Math.min(feed.length, guestPreview);
  const shown = feed.slice(0, Math.min(visibleCount, effectiveCap));
  const hasMore = user ? visibleCount < feed.length : feed.length > guestPreview;

  const onToggleLike = useCallback(
    (sample: R2Sample) => {
      if (!user) return;
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (next.has(sample.id)) next.delete(sample.id);
        else next.add(sample.id);
        return next;
      });
    },
    [user],
  );

  return (
    <section className="space-y-1" data-discovery="motion2ai-creation">
      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 pb-2 pt-1 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setVisibleCount(user ? signedInPage : guestPreview);
              }}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition",
                tab === t.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/70 bg-card/80 text-foreground hover:border-primary/40",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Nothing here yet. Tap + to create.
        </p>
      ) : (
        <>
          <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-2 lg:grid-cols-3 lg:max-w-5xl">
            {shown.map((s) => (
              <GalleryMediaCard
                key={s.id}
                sample={s}
                liked={likedIds.has(s.id)}
                onToggleLike={onToggleLike}
                onOpenViewer={user ? setViewer : undefined}
                size="default"
                deferVideo={!user}
              />
            ))}
          </div>

          {hasMore ? (
            <div className="flex flex-col items-center gap-3 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 16)}
                  className="rounded-full border border-border bg-card px-5 py-2 text-sm font-semibold text-foreground hover:border-primary/40"
                >
                  Load more
                </button>
              ) : (
                <div className="mx-auto max-w-sm rounded-2xl border border-border bg-card/80 px-4 py-4 text-center shadow-sm">
                  <p className="text-sm font-semibold text-foreground">Want to see more?</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Sign in free to open the full gallery and start editing.
                  </p>
                  <Link
                    to="/auth"
                    search={{ mode: "signin" as const, redirect: "/" }}
                    className="mt-3 inline-flex rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                  >
                    Sign in to continue
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </>
      )}

      <DiscoveryMediaViewer
        sample={viewer}
        open={!!viewer}
        onClose={() => setViewer(null)}
        playlist={feed}
        onSelect={setViewer}
      />
    </section>
  );
}

export function getExtraaSamples(): R2Sample[] {
  return [];
}
export function isExtraaCandidate(_s: R2Sample): boolean {
  return false;
}
export function getAllDiscoverySamples(): R2Sample[] {
  return dedupe([
    ...getAccount2SignedInVideos(),
    ...getAccount2SignedInImages(),
    ...getAllDiscoverSamples(),
  ]);
}
