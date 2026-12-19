import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import { Header } from "@/components/Header";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  getDiscoverImageSamples,
  getDiscoverVideoSamples,
  type DiscoverSample,
} from "@/lib/discover-r2-samples";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Crop,
  Eraser,
  Filter,
  Info,
  Circle,
  Play,
  X,
} from "lucide-react";

export const Route = createFileRoute("/discover")({
  head: () =>
    pageHead({
      title: `Discover — ${SITE_NAME}`,
      description: "Explore sample AI image and video results from Motio2edit.",
      path: "/discover",
    }),
  component: DiscoverPage,
});

type Tab = "images" | "videos";

/** Quick tools restored on Discover (not full tool catalog). */
const QUICK_TOOLS = [
  {
    id: "filters",
    label: "Filter",
    description: "Lens & color looks",
    to: "/studio/image/filters" as const,
    icon: Filter,
  },
  {
    id: "remove-bg",
    label: "BG remover",
    description: "One-click cutout",
    to: "/studio/image/remove-bg" as const,
    icon: Eraser,
  },
  {
    id: "circle",
    label: "Circle 2edit",
    description: "Mask, remove, add",
    to: "/studio/image/circle-remove" as const,
    icon: Circle,
  },
  {
    id: "crop",
    label: "Crop",
    description: "Crop & reframe",
    to: "/studio/cropmix" as const,
    icon: Crop,
  },
] as const;

function DiscoverPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [tab, setTab] = useState<Tab>("images");
  const [selected, setSelected] = useState<DiscoverSample | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const images = useMemo(() => getDiscoverImageSamples(), []);
  const videos = useMemo(() => getDiscoverVideoSamples(), []);
  const items = tab === "images" ? images : videos;

  const openInfo = useCallback((item: DiscoverSample) => {
    setSelected(item);
    setSheetOpen(true);
  }, []);

  return (
    <div
      className={cn(
        "min-h-[100dvh]",
        isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
      )}
    >
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6 pb-20">
        {/* Title — no Open Studio */}
        <div className="mb-5">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Discover</h1>
          <p
            className={cn(
              "mt-1 max-w-xl text-sm",
              isDark ? "text-white/55" : "text-muted-foreground",
            )}
          >
            Sample looks and styles from Motio2edit. Tap a card for details — nothing is sent to
            Studio.
          </p>
        </div>

        {/* Quick tools: Filter, BG remover, Circle 2edit, Crop */}
        <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.id}
                to={tool.to}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border px-3 py-3 transition",
                  isDark
                    ? "border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]"
                    : "border-border bg-card/80 shadow-sm hover:border-primary/25 hover:bg-card",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                    isDark ? "bg-[#FF6A1A]/15 text-[#FF6A1A]" : "bg-primary/10 text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold leading-tight">
                    {tool.label}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-[11px]",
                      isDark ? "text-white/45" : "text-muted-foreground",
                    )}
                  >
                    {tool.description}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {/* Images / Videos tabs */}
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
              onClick={() => setTab(id)}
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

        {/* Media grid — aspect-safe, info on click (no Studio redirect) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <DiscoverMediaCard
              key={item.id}
              item={item}
              isDark={isDark}
              onInfo={() => openInfo(item)}
            />
          ))}
        </div>

        {items.length === 0 && (
          <p
            className={cn(
              "py-16 text-center text-sm",
              isDark ? "text-white/45" : "text-muted-foreground",
            )}
          >
            No samples in this tab yet.
          </p>
        )}
      </main>

      {/* Info sheet — view only; does not open Studio with prompt */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className={cn(
            "flex max-h-[92vh] flex-col gap-0 overflow-hidden rounded-t-3xl p-0 sm:max-w-lg sm:left-1/2 sm:-translate-x-1/2",
          )}
        >
          {selected && (
            <>
              <div
                className={cn(
                  "relative shrink-0 overflow-hidden",
                  isDark ? "bg-black" : "bg-zinc-100",
                )}
                style={{
                  aspectRatio: selected.kind === "video" ? "9 / 16" : "4 / 5",
                  maxHeight: "52vh",
                }}
              >
                {selected.kind === "image" ? (
                  <img
                    src={selected.url}
                    alt={selected.title}
                    className="absolute inset-0 h-full w-full object-contain object-center"
                  />
                ) : (
                  <video
                    src={selected.url}
                    className="absolute inset-0 h-full w-full object-contain object-center"
                    controls
                    playsInline
                    loop
                    muted
                    autoPlay
                  />
                )}
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSheetOpen(false)}
                  className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-8 pt-4">
                <SheetHeader className="space-y-1 text-left">
                  <SheetTitle className="text-base font-bold">{selected.title}</SheetTitle>
                  <SheetDescription className="text-xs">
                    {selected.category}
                    {selected.kind === "video" ? " · Video" : " · Image"}
                  </SheetDescription>
                </SheetHeader>

                {selected.prompt ? (
                  <div className="mt-4">
                    <p
                      className={cn(
                        "mb-1.5 text-[11px] font-semibold uppercase tracking-wide",
                        isDark ? "text-white/40" : "text-muted-foreground",
                      )}
                    >
                      Sample prompt
                    </p>
                    <p
                      className={cn(
                        "rounded-xl border p-3 text-sm leading-relaxed",
                        isDark
                          ? "border-white/10 bg-white/[0.04] text-white/80"
                          : "border-border bg-muted/40 text-foreground/90",
                      )}
                    >
                      {selected.prompt}
                    </p>
                    <p
                      className={cn(
                        "mt-2 text-[11px]",
                        isDark ? "text-white/35" : "text-muted-foreground",
                      )}
                    >
                      This is a reference only — it is not loaded into the Studio prompt bar.
                    </p>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * Media card with safe aspect handling:
 * - Uses object-contain so portrait/landscape media is never stretched.
 * - Updates frame ratio from natural dimensions when available.
 * - i button opens info; card body also opens info (never Studio).
 */
function DiscoverMediaCard({
  item,
  isDark,
  onInfo,
}: {
  item: DiscoverSample;
  isDark: boolean;
  onInfo: () => void;
}) {
  const [ratio, setRatio] = useState<string | null>(null);

  const onMediaMeta = useCallback(
    (w: number, h: number) => {
      if (!w || !h) return;
      const r = w / h;
      const clamped = Math.min(1.35, Math.max(0.55, r));
      setRatio(`${clamped}`);
    },
    [],
  );

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border text-left transition",
        isDark
          ? "border-white/10 bg-white/[0.03]"
          : "border-border bg-card/80 shadow-sm",
      )}
    >
      <button
        type="button"
        onClick={onInfo}
        className="block w-full text-left"
        aria-label={`View ${item.title}`}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden",
            isDark ? "bg-black/40" : "bg-zinc-100",
          )}
          style={{
            aspectRatio: ratio ?? (item.kind === "video" ? "9 / 16" : "1 / 1"),
            minHeight: 120,
            maxHeight: 320,
          }}
        >
          {item.kind === "image" ? (
            <img
              src={item.url}
              alt={item.title}
              className="absolute inset-0 h-full w-full object-contain object-center transition duration-300 group-hover:scale-[1.02]"
              loading="lazy"
              decoding="async"
              onLoad={(e) => {
                const el = e.currentTarget;
                onMediaMeta(el.naturalWidth, el.naturalHeight);
              }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.opacity = "0.25";
              }}
            />
          ) : (
            <>
              <video
                src={item.url}
                className="absolute inset-0 h-full w-full object-contain object-center"
                muted
                playsInline
                loop
                preload="metadata"
                controls={false}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  onMediaMeta(v.videoWidth, v.videoHeight);
                  try {
                    void v.play();
                  } catch {
                    /* ignore autoplay limits */
                  }
                }}
              />
              <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                <Play className="h-3 w-3 fill-current" />
                Video
              </span>
            </>
          )}
        </div>
      </button>

      <div className="flex items-start gap-1.5 px-2.5 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold leading-snug">{item.title}</p>
          <p
            className={cn(
              "truncate text-[10px]",
              isDark ? "text-white/40" : "text-muted-foreground",
            )}
          >
            {item.category}
          </p>
        </div>
        <button
          type="button"
          onClick={onInfo}
          aria-label={`Info about ${item.title}`}
          className={cn(
            "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition",
            isDark
              ? "border-white/15 text-white/70 hover:bg-white/10 hover:text-white"
              : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
