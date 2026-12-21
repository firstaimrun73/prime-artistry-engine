export type DiscoverItem = {
  id: string;
  title?: string;
  prompt?: string;
  imageUrl?: string;
  thumbUrl?: string;
  alt?: string;
};

/**
 * Horizontal auto-scrolling Discover strip.
 * Consistent 4:3 tiles, object-cover, liquid glass edges, smooth loop.
 */
export function DiscoverGrid({
  items,
  onPick,
  hidden = false,
}: {
  items: DiscoverItem[];
  onPick?: (item: DiscoverItem) => void;
  hidden?: boolean;
}) {
  if (hidden || !items.length) return null;

  const loop = items.length < 6 ? [...items, ...items, ...items] : [...items, ...items];

  return (
    <section aria-label="Discover" className="min-w-0 overflow-hidden">
      <h2 className="mb-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-foreground/50">
        Discover
      </h2>
      <div className="m2e-discover-track relative -mx-1">
        <style>{`
          @keyframes m2e-discover-scroll {
            0% { transform: translate3d(0,0,0); }
            100% { transform: translate3d(-50%,0,0); }
          }
          .m2e-discover-track .m2e-discover-row {
            display: flex;
            gap: 0.625rem;
            width: max-content;
            animation: m2e-discover-scroll 32s linear infinite;
            will-change: transform;
          }
          .m2e-discover-track:hover .m2e-discover-row,
          .m2e-discover-track:focus-within .m2e-discover-row {
            animation-play-state: paused;
          }
          @media (hover: none) {
            .m2e-discover-track:active .m2e-discover-row {
              animation-play-state: paused;
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .m2e-discover-track .m2e-discover-row {
              animation: none;
            }
          }
          .m2e-discover-card {
            aspect-ratio: 4 / 3;
            width: 7.5rem;
            height: auto;
          }
          @media (min-width: 640px) {
            .m2e-discover-card {
              width: 9rem;
            }
          }
        `}</style>
        <ul className="m2e-discover-row list-none p-0 m-0">
          {loop.map((t, i) => {
            const src = t.thumbUrl || t.imageUrl || "";
            return (
              <li key={`${t.id}-${i}`} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onPick?.(t)}
                  className="m2e-discover-card group relative block overflow-hidden rounded-2xl border border-white/12 bg-white/5 shadow-md backdrop-blur-md transition duration-300 ease-out active:scale-[0.97] hover:border-white/25 hover:shadow-lg"
                  aria-label={t.title || t.alt || "Discover sample"}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={t.alt || t.title || ""}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/10 to-white/5 text-[10px] text-white/40">
                      Sample
                    </div>
                  )}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/5 opacity-80" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
