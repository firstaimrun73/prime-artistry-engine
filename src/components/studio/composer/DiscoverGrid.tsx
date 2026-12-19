import { useCallback, useEffect, useRef, useState } from "react";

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
 * ~35 px/s, pauses on hover/touch/drag, resumes after 2s, honors prefers-reduced-motion.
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
  const trackRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLUListElement>(null);
  const rafRef = useRef<number | null>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotionRef = useRef(false);
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  const pause = useCallback(() => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  }, []);

  const scheduleResume = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, 2000);
  }, []);

  useEffect(() => {
    if (hidden || !items.length) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotionRef.current = mq.matches;
    const onMq = () => {
      reduceMotionRef.current = mq.matches;
    };
    mq.addEventListener?.("change", onMq);

    let last = performance.now();
    const SPEED = 35; // px per second

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const row = rowRef.current;
      if (row && !pausedRef.current && !reduceMotionRef.current) {
        const half = row.scrollWidth / 2;
        if (half > 0) {
          offsetRef.current = (offsetRef.current + SPEED * dt) % half;
          row.style.transform = `translateX(${-offsetRef.current}px)`;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
      mq.removeEventListener?.("change", onMq);
    };
  }, [hidden, items.length]);

  if (hidden || !items.length) return null;

  // Duplicate for seamless loop
  const loop = items.length < 6 ? [...items, ...items, ...items] : [...items, ...items];

  return (
    <section aria-label="Discover" className="min-w-0 overflow-hidden">
      <h2 className="mb-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-foreground/50">
        Discover
      </h2>
      <div
        ref={trackRef}
        className="m2e-discover-track relative -mx-1 overflow-hidden"
        onMouseEnter={pause}
        onMouseLeave={scheduleResume}
        onTouchStart={pause}
        onTouchEnd={scheduleResume}
        onPointerDown={pause}
        onPointerUp={scheduleResume}
      >
        <ul
          ref={rowRef}
          className="m2e-discover-row flex list-none gap-2 p-0 m-0 w-max will-change-transform"
          style={{ scrollbarWidth: "none" }}
        >
          {loop.map((t, i) => {
            const src = t.thumbUrl || t.imageUrl || "";
            const key = `${t.id}-${i}`;
            const isBroken = !src || broken[key];
            return (
              <li key={key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onPick?.(t)}
                  className="relative block h-20 w-28 overflow-hidden rounded-xl border border-white/10 bg-white/5 transition active:scale-[0.98] sm:h-24 sm:w-32"
                  aria-label={t.title || t.alt || "Discover sample"}
                >
                  {!isBroken && (
                    <img
                      src={src}
                      alt={t.alt || t.title || ""}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      onError={() => setBroken((prev) => ({ ...prev, [key]: true }))}
                    />
                  )}
                  {isBroken && (
                    <span
                      className="flex h-full w-full items-end justify-center bg-gradient-to-br from-white/10 via-white/5 to-transparent px-2 pb-2 text-[10px] font-medium text-foreground/60"
                      aria-hidden
                    >
                      {t.title || "Sample"}
                    </span>
                  )}
                  {!isBroken && t.title && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-medium text-white/95">
                      {t.title}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
