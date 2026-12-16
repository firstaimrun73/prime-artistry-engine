import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  getDiscoverImageSamples,
  getDiscoverVideoSamples,
  type DiscoverSample,
} from "@/lib/discover-r2-samples";

export const Route = createFileRoute("/discover")({
  head: () =>
    pageHead({
      title: `Discover — ${SITE_NAME}`,
      description: "Explore sample AI image and video results from Motio2edit Studio.",
      path: "/discover",
    }),
  component: DiscoverPage,
});

type Tab = "images" | "videos";

function DiscoverPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [tab, setTab] = useState<Tab>("images");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const images = useMemo(() => getDiscoverImageSamples(), []);
  const videos = useMemo(() => getDiscoverVideoSamples(), []);
  const items = tab === "images" ? images : videos;

  const openInStudio = (item: DiscoverSample) => {
    const mode = item.kind === "video" ? "video" : "image";
    const q = new URLSearchParams();
    q.set("mode", mode);
    if (item.prompt) q.set("prompt", item.prompt);
    if (item.url) q.set("sample", item.url);
    window.location.assign(`/studio?${q.toString()}`);
  };

  const pauseAllVideos = (exceptId?: string) => {
    videoRefs.current.forEach((el, id) => {
      if (exceptId && id === exceptId) return;
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        /* ignore */
      }
    });
  };

  return (
    <div
      className={cn(
        "min-h-[100dvh]",
        isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
      )}
    >
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Discover</h1>
            <p
              className={cn(
                "mt-1 max-w-xl text-sm",
                isDark ? "text-white/55" : "text-muted-foreground",
              )}
            >
              Sample looks and styles from Motio2edit. Open any card in Studio to remix.
            </p>
          </div>
          <Link
            to="/studio"
            className="shrink-0 rounded-full bg-[#FF6A1A] px-4 py-2 text-sm font-semibold text-white"
          >
            Open Studio
          </Link>
        </div>

        <div
          className={cn(
            "mb-5 inline-flex rounded-full border p-1",
            isDark ? "border-white/10 bg-white/[0.04]" : "border-border bg-muted/40",
          )}
        >
          {(
            [
              ["images", `Images (${images.length})`],
              ["videos", `Videos (${videos.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                pauseAllVideos();
                setPlayingId(null);
                setTab(id);
              }}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                tab === id
                  ? "bg-[#FF6A1A] text-white"
                  : isDark
                    ? "text-white/55 hover:text-white"
                    : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Uniform responsive grid — fixed aspect boxes prevent mixed sizes */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openInStudio(item)}
              className={cn(
                "group flex flex-col overflow-hidden rounded-2xl border text-left transition",
                isDark
                  ? "border-white/10 bg-white/[0.03] hover:border-white/20"
                  : "border-border bg-card/80 shadow-sm hover:border-primary/30",
              )}
            >
              <div
                className={cn(
                  "relative w-full overflow-hidden bg-black/25",
                  /* Images: portrait 4:5 · Videos: 16:9 for consistent rows */
                  item.kind === "video" ? "aspect-video" : "aspect-[4/5]",
                )}
              >
                {item.kind === "image" ? (
                  <img
                    src={item.url}
                    alt={item.title}
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.opacity = "0.2";
                    }}
                  />
                ) : (
                  <video
                    ref={(el) => {
                      if (el) videoRefs.current.set(item.id, el);
                      else videoRefs.current.delete(item.id);
                    }}
                    src={item.url}
                    className="absolute inset-0 h-full w-full object-cover"
                    muted
                    playsInline
                    loop
                    preload="none"
                    controls={playingId === item.id}
                    onClick={(e) => {
                      // Preview only this video; don't open Studio yet
                      e.stopPropagation();
                      const el = e.currentTarget;
                      if (playingId === item.id) {
                        el.pause();
                        setPlayingId(null);
                        return;
                      }
                      pauseAllVideos(item.id);
                      setPlayingId(item.id);
                      void el.play().catch(() => undefined);
                    }}
                    onMouseEnter={(e) => {
                      if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
                        pauseAllVideos(item.id);
                        setPlayingId(item.id);
                        void e.currentTarget.play().catch(() => undefined);
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.pause();
                      if (playingId === item.id) setPlayingId(null);
                    }}
                  />
                )}
                <span
                  className={cn(
                    "pointer-events-none absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    isDark ? "bg-black/55 text-white/90" : "bg-background/90 text-foreground",
                  )}
                >
                  {item.category}
                </span>
              </div>
              <div className="min-h-[2.75rem] px-2.5 py-2">
                <p className="line-clamp-1 text-xs font-medium">{item.title}</p>
                <p
                  className={cn(
                    "mt-0.5 text-[10px]",
                    isDark ? "text-white/40" : "text-muted-foreground",
                  )}
                >
                  {item.kind === "video" ? "Video sample" : "Image sample"} · Open in Studio
                </p>
              </div>
            </button>
          ))}
        </div>

        <p
          className={cn(
            "mt-6 text-center text-xs",
            isDark ? "text-white/40" : "text-muted-foreground",
          )}
        >
          Results can vary. Review before sharing. Generations use credits on your plan.
        </p>
      </main>
    </div>
  );
}
