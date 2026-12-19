 
import { useLayoutEffect } from "react";

export function useAutosizeTextarea(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxLines = 6
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const resize = () => {
      const style = getComputedStyle(el);
      const lineHeight = parseFloat(style.lineHeight) || 24;

      el.style.height = "auto";

      const padding =
        parseFloat(style.paddingTop) +
        parseFloat(style.paddingBottom);

      const maxHeight = lineHeight * maxLines + padding;

      el.style.height =
        Math.min(el.scrollHeight, maxHeight) + "px";

      el.style.overflowY =
        el.scrollHeight > maxHeight ? "auto" : "hidden";
    };

    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(el);

    return () => observer.disconnect();
  }, [ref, value, maxLines]);
}
 