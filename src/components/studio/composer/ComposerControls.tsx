import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Lock, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChipGroup, type ChipOption } from "./ChipGroup";
import {
  CUSTOM_ASPECT,
  CUSTOM_LIMITS,
  DEFAULT_SETTINGS,
  IMAGE_ASPECTS,
  IMAGE_QUALITIES,
  VIDEO_ASPECTS,
  VIDEO_DURATIONS,
  parseCustomAspect,
  type ComposerSettings,
  type Intelligence,
} from "./studioOptions";

/**
 * One compact row — [Standard] [Premium 🔒] [Auto ⌄] — plus the in-flow
 * advanced drawer that opens under the Auto control. There is no separate
 * "Composer" button: the drawer *is* the composer.
 *
 * The drawer lives in normal document flow (CSS grid-rows 0fr → 1fr), so it
 * can't be clipped by a parent's overflow and it pushes content down smoothly
 * instead of covering it.
 */
export function ComposerControls({
  isVideo,
  accent,
  intelligence,
  onIntelligence,
  premiumOk,
  onLocked,
  settings,
  onChange,
  customized,
  costLabel,
  disabled,
}: {
  isVideo: boolean;
  accent: string;
  intelligence: Intelligence;
  onIntelligence: (t: Intelligence) => void;
  premiumOk: boolean;
  onLocked: () => void;
  settings: ComposerSettings;
  onChange: (patch: Partial<ComposerSettings>) => void;
  customized: boolean;
  costLabel: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  // Outside tap/click closes the drawer.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Escape closes and returns focus to the trigger.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const viaKeyboard = e.detail === 0;
    setOpen((o) => !o);
    if (!open && viaKeyboard) {
      // keyboard users land inside the drawer; touch users aren't interrupted
      requestAnimationFrame(() =>
        rootRef.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus(),
      );
    }
  };

  const aspectOptions: ChipOption<string>[] = [
    ...IMAGE_ASPECTS.map((a) => ({ value: a as string, label: a })),
    { value: CUSTOM_ASPECT, label: "Custom", locked: !premiumOk },
  ];
  const videoAspectOptions: ChipOption<string>[] = VIDEO_ASPECTS.map((a) => ({ value: a, label: a }));
  const durationOptions: ChipOption<number>[] = VIDEO_DURATIONS.map((d) => ({ value: d, label: `${d}s` }));

  const customCheck =
    settings.imageAspect === CUSTOM_ASPECT ? parseCustomAspect(settings.customW, settings.customH) : null;

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

  const pill = (active: boolean) =>
    cn(
      "inline-flex h-8 items-center gap-1 rounded-full border px-3.5 text-xs font-semibold transition-colors",
      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/60",
      active ? "border-transparent text-white" : "border-foreground/12 bg-foreground/5 text-foreground/70 hover:bg-foreground/10",
    );

  return (
    <div ref={rootRef} onKeyDown={onKeyDown} className="relative z-20">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onIntelligence("standard")}
          aria-pressed={intelligence === "standard"}
          style={intelligence === "standard" ? { backgroundColor: accent } : undefined}
          className={pill(intelligence === "standard")}
        >
          Standard
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => (premiumOk ? onIntelligence("premium") : onLocked())}
          aria-pressed={intelligence === "premium"}
          style={intelligence === "premium" ? { backgroundColor: accent } : undefined}
          className={pill(intelligence === "premium")}
        >
          Premium
          {!premiumOk && <Lock className="h-3 w-3" aria-hidden />}
        </button>

        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls={drawerId}
          onClick={toggle}
          className={cn(
            "inline-flex h-8 items-center gap-1 rounded-full border px-3.5 text-xs font-semibold transition-colors",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/60",
            open ? "border-foreground/30 bg-foreground/15 text-foreground" : "border-foreground/12 bg-foreground/5 text-foreground/80 hover:bg-foreground/10",
          )}
        >
          Auto
          {customized && (
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} aria-label="Custom settings active" />
          )}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </button>
      </div>

      <div
        id={drawerId}
        role="group"
        aria-label={isVideo ? "Video settings" : "Image settings"}
        aria-hidden={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility,margin] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          open ? "visible mt-2 grid-rows-[1fr] opacity-100" : "invisible mt-0 grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 rounded-2xl border border-foreground/12 bg-card/70 p-3 shadow-lg backdrop-blur-xl">
            {isVideo ? (
              <>
                <ChipGroup
                  label="Aspect ratio"
                  options={videoAspectOptions}
                  value={settings.videoAspect}
                  onChange={(v) => onChange({ videoAspect: v as ComposerSettings["videoAspect"] })}
                  accent={accent}
                  disabled={disabled}
                />
                <ChipGroup
                  label="Duration"
                  options={durationOptions}
                  value={settings.videoDuration}
                  onChange={(v) => onChange({ videoDuration: v as ComposerSettings["videoDuration"] })}
                  accent={accent}
                  disabled={disabled}
                />
              </>
            ) : (
              <>
                <ChipGroup
                  label="Quality"
                  options={IMAGE_QUALITIES}
                  value={settings.imageQuality}
                  onChange={(v) => onChange({ imageQuality: v })}
                  accent={accent}
                  disabled={disabled}
                />
                <ChipGroup
                  label="Aspect ratio"
                  options={aspectOptions}
                  value={settings.imageAspect}
                  onChange={(v) => onChange({ imageAspect: v })}
                  onLockedClick={onLocked}
                  accent={accent}
                  disabled={disabled}
                />
                {settings.imageAspect === CUSTOM_ASPECT && (
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        inputMode="numeric"
                        aria-label="Custom width"
                        value={settings.customW}
                        onChange={(e) => onChange({ customW: digits(e.target.value) })}
                        className="h-9 w-20 rounded-lg border border-foreground/15 bg-foreground/5 px-2 text-center text-base tabular-nums focus:outline-none focus-visible:border-foreground/40"
                      />
                      <span className="text-foreground/50" aria-hidden>×</span>
                      <input
                        inputMode="numeric"
                        aria-label="Custom height"
                        value={settings.customH}
                        onChange={(e) => onChange({ customH: digits(e.target.value) })}
                        className="h-9 w-20 rounded-lg border border-foreground/15 bg-foreground/5 px-2 text-center text-base tabular-nums focus:outline-none focus-visible:border-foreground/40"
                      />
                      {customCheck?.ok && (
                        <span className="text-xs text-foreground/50">= {customCheck.aspect}</span>
                      )}
                    </div>
                    <p className={cn("mt-1 text-[11px]", customCheck && !customCheck.ok ? "text-red-500" : "text-foreground/45")} role="status">
                      {customCheck && !customCheck.ok
                        ? customCheck.error
                        : `${CUSTOM_LIMITS.min}–${CUSTOM_LIMITS.max}, up to ${CUSTOM_LIMITS.maxRatio}:1`}
                    </p>
                  </div>
                )}
              </>
            )}

            <div className="flex items-center justify-between border-t border-foreground/10 pt-2">
              <span className="text-[11px] text-foreground/50">{costLabel}</span>
              <button
                type="button"
                disabled={disabled || !customized}
                onClick={() =>
                  onChange(
                    isVideo
                      ? { videoAspect: DEFAULT_SETTINGS.videoAspect, videoDuration: DEFAULT_SETTINGS.videoDuration }
                      : {
                          imageQuality: DEFAULT_SETTINGS.imageQuality,
                          imageAspect: DEFAULT_SETTINGS.imageAspect,
                          customW: DEFAULT_SETTINGS.customW,
                          customH: DEFAULT_SETTINGS.customH,
                        },
                  )
                }
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-foreground/60 hover:text-foreground disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" aria-hidden /> Reset to Auto
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}