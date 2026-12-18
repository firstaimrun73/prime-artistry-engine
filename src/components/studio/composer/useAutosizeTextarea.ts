import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

const COPIED = [
  "font-family", "font-size", "font-weight", "font-style", "letter-spacing", "word-spacing",
  "text-transform", "text-indent", "line-height", "padding-top", "padding-bottom",
  "padding-left", "padding-right", "border-top-width", "border-bottom-width",
  "border-left-width", "border-right-width", "box-sizing", "white-space",
  "overflow-wrap", "word-break", "tab-size",
];

/**
 * Grows a textarea from 1 line up to `maxLines`, then scrolls inside it.
 *
 * Height is measured on an off-screen mirror textarea (not by setting
 * `height:auto` on the real one), so the real element only ever goes from one
 * px value to another. That keeps the CSS height transition smooth, avoids
 * flicker, and never disturbs the caret or scroll position.
 */
export function useAutosizeTextarea(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxLines = 4,
) {
  const mirrorRef = useRef<HTMLTextAreaElement | null>(null);
  const lastWidth = useRef(0);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    let m = mirrorRef.current;
    if (!m) {
      m = document.createElement("textarea");
      m.setAttribute("aria-hidden", "true");
      m.tabIndex = -1;
      m.readOnly = true;
      m.rows = 1;
      document.body.appendChild(m);
      mirrorRef.current = m;
    }
    const cs = getComputedStyle(el);
    for (const p of COPIED) m.style.setProperty(p, cs.getPropertyValue(p));
    const bl = parseFloat(cs.borderLeftWidth) || 0;
    const br = parseFloat(cs.borderRightWidth) || 0;
    const bt = parseFloat(cs.borderTopWidth) || 0;
    const bb = parseFloat(cs.borderBottomWidth) || 0;
    const pt = parseFloat(cs.paddingTop) || 0;
    const pb = parseFloat(cs.paddingBottom) || 0;
    Object.assign(m.style, {
      position: "absolute",
      top: "0",
      left: "-9999px",
      height: "0",
      minHeight: "0",
      maxHeight: "none",
      overflow: "hidden",
      visibility: "hidden",
      pointerEvents: "none",
      // clientWidth excludes any visible scrollbar, like the real text area
      width: `${el.clientWidth + bl + br}px`,
    });
    m.value = el.value;

    const fontSize = parseFloat(cs.fontSize) || 16;
    const lh = parseFloat(cs.lineHeight);
    const line = Number.isFinite(lh) ? lh : fontSize * 1.4;
    const chrome = pt + pb + bt + bb;
    const oneLine = line + chrome;
    const max = line * maxLines + chrome;
    const content = m.scrollHeight + bt + bb;
    const next = Math.round(Math.min(Math.max(content, oneLine), max));

    el.style.height = `${next}px`;
    el.style.overflowY = content > max + 1 ? "auto" : "hidden";
  }, [ref, maxLines]);

  // Re-measure whenever the text changes (before paint, so no flash).
  useLayoutEffect(() => {
    measure();
  }, [value, measure]);

  // Re-measure when the width changes (rotation, drawer, keyboard) or fonts load.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    lastWidth.current = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidth.current) {
        lastWidth.current = el.clientWidth;
        measure();
      }
    });
    ro.observe(el);
    void document.fonts?.ready?.then(measure);
    return () => {
      ro.disconnect();
      mirrorRef.current?.remove();
      mirrorRef.current = null;
    };
  }, [ref, measure]);
}