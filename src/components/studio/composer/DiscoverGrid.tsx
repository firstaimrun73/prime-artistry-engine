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
 * Hidden while the user is focused on / typing in the prompt bar.
 */
export function DiscoverGrid({
  items,
  onPick,
  hidden = false,
}: {
  items: DiscoverItem[];
  onPick?: (item: DiscoverItem) => void;
  /** Hide the strip while prompt is focused or has content */
  hidden?: boolean;
}) {
  if (hidden || !items.length) return null;

  // Duplicate for seamless loop
  const loop = items.length < 6 ? [...items, ...items, ...items] : [...items, ...items];

  return (
    <section aria-label="Discover" className="min-w-0 overflow-hidden">
      <h2 className="mb-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-foreground/50">
        Discover
      </h2>
      <div className="m2e-discover-track relative -mx-1">
        <style>{`
          @keyframes m2e-discover-scroll {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .m2e-discover-track .m2e-discover-row {
            display: flex;
            gap: 0.5rem;
            width: max-content;
            animation: m2e-discover-scroll 28s linear infinite;
          }
          .m2e-discover-track:hover .m2e-discover-row,
          .m2e-discover-track:focus-within .m2e-discover-row {
            animation-play-state: paused;
          }
          @media (prefers-reduced-motion: reduce) {
            .m2e-discover-track .m2e-discover-row {
              animation: none;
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
                  className="block h-20 w-28 overflow-hidden rounded-xl border border-white/10 bg-white/5 transition active:scale-[0.98] sm:h-24 sm:w-32"
                  aria-label={t.title || t.alt || "Discover sample"}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={t.alt || t.title || ""}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        const el = e.currentTarget;
                        el.style.display = "none";
                        const fallback = el.nextElementSibling as HTMLElement | null;
                        if (fallback) fallback.hidden = false;
                      }}
                    />
                  ) : null}
                  <span
                    className="flex h-full w-full items-center justify-center px-2 text-[10px] text-foreground/40"
                    hidden={Boolean(src)}
                  >
                    {t.title || "Sample"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
