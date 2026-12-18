/**
 * Mobile keyboard / visualViewport helpers for AI Studio composer.
 */
import { useEffect, useState, type RefObject } from "react";

/** Returns keyboard overlap in px (0 when closed). */
export function useKeyboardInset(): number {
  const [keyboardInset, setKeyboardInset] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const sync = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardInset(inset > 48 ? inset : 0);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);
  return keyboardInset;
}

/** Auto-grow a textarea up to maxLines, then scroll internally. */
export function useAutoGrowTextarea(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxLines = 4,
  linePx = 22,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const minH = linePx * 1.2;
    const maxH = linePx * maxLines;
    el.style.height = "auto";
    const next = Math.min(maxH, Math.max(minH, el.scrollHeight));
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
  }, [ref, value, maxLines, linePx]);
}
