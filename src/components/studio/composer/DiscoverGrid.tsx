export type DiscoverItem = {
  id: string;
  src: string;
  alt?: string;
  /** optional: tapping the tile fills the prompt with this */
  prompt?: string;
};

/**
 * The 12 Discover tiles. Always rendered (never hidden on focus/typing).
 * It sits in normal flow *below* the prompt bar, so when the textarea grows
 * the browser moves this block down every frame of the textarea's CSS height
 * transition — that's the drawer-like displacement. Nothing is animated with
 * display:none, nothing overlays, nothing is remounted.
 */
export function DiscoverGrid({
  items,
  onPick,
}: {
  items: DiscoverItem[];
  onPick?: (item: DiscoverItem) => void;
}) {
  const tiles = items.slice(0, 12);
  return (
    <section aria-label="Discover" className="min-w-0">
      <h2 className="mb-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-foreground/50">Discover</h2>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((t) => (
          <li key={t.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onPick?.(t)}
              className="block aspect-square w-full overflow-hidden rounded-xl border border-foreground/10 bg-foreground/5"
            >
              <img src={t.src} alt={t.alt ?? ""} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}