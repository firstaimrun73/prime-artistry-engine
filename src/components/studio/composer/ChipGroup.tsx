import { useRef } from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export type ChipOption<T extends string | number> = {
  value: T;
  label: string;
  locked?: boolean;
};

/**
 * Accessible single-choice group built from plain buttons (no native <select>,
 * so no Android/iOS system sheet). Arrow keys move + select, Home/End jump.
 */
export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  onLockedClick,
  accent,
  disabled,
}: {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
  onLockedClick?: (v: T) => void;
  accent: string;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const pick = (o: ChipOption<T>) => {
    if (disabled) return;
    if (o.locked) onLockedClick?.(o.value);
    else onChange(o.value);
  };

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const n = options.length;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    refs.current[next]?.focus();
    const o = options[next];
    if (!o.locked) onChange(o.value);
  };

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));

  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground/50">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <button
              key={String(o.value)}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={o.locked || undefined}
              tabIndex={i === selectedIndex ? 0 : -1}
              disabled={disabled}
              onClick={() => pick(o)}
              onKeyDown={(e) => onKeyDown(e, i)}
              style={selected ? { backgroundColor: accent, borderColor: accent } : undefined}
              className={cn(
                "inline-flex h-8 min-w-[2.75rem] items-center justify-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/60",
                selected
                  ? "text-white"
                  : "border-foreground/15 bg-foreground/5 text-foreground/75 hover:bg-foreground/10",
                o.locked && "opacity-70",
                disabled && "pointer-events-none opacity-50",
              )}
            >
              {o.label}
              {o.locked && <Lock className="h-3 w-3" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}