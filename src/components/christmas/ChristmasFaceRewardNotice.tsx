/**
 * Compact Christmas face-reward notice for Image Studio only.
 * Dismissible; fixed top strip so it never covers Generate / upload controls.
 * Does not claim automatic face detection or guaranteed prizes.
 */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { isChristmasGiftActive } from "@/lib/campaign-config";

const DISMISS_KEY = "motio2edit-christmas-face-reward-notice-v1";

export function ChristmasFaceRewardNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isChristmasGiftActive()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
      setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[45] px-3 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4"
      role="region"
      aria-label="Christmas reward alert"
    >
      <div className="pointer-events-auto relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-red-500/35 bg-gradient-to-r from-[#1a0a0a]/95 via-[#2a1210]/95 to-[#1a1408]/95 shadow-lg shadow-orange-500/15 backdrop-blur-md">
        <div
          className="pointer-events-none absolute -left-6 -top-8 h-24 w-24 rounded-full bg-red-600/20 blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-4 top-0 h-16 w-16 rounded-full bg-[#FF5A1F]/25 blur-xl"
          aria-hidden
        />

        <div className="relative flex gap-3 px-3 py-2.5 sm:items-center sm:px-4 sm:py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-600/40 to-orange-500/30 text-xl shadow-inner">
            <span aria-hidden>🎅</span>
          </div>

          <div className="min-w-0 flex-1 pr-6 sm:pr-0">
            <p className="text-sm font-bold tracking-tight text-white">
              <span className="mr-1" aria-hidden>
                🎅
              </span>
              Christmas Reward Alert!
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-white/80 sm:text-xs">
              Did AI change your face in your generated photo? Don&apos;t worry! Join our Christmas
              celebration and get a chance to win exciting Christmas rewards. Eligibility depends on
              noticeable face-identity changes and campaign rules — rewards are not guaranteed for
              every generation.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Link
                to="/pricing"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF5A1F] to-red-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-md shadow-orange-500/25 transition hover:opacity-95 sm:text-xs"
              >
                <span aria-hidden>🎁</span>
                Discover Christmas Rewards
              </Link>
              <span className="text-[10px] text-white/50">Motio2edit Christmas celebration</span>
            </div>
          </div>

          <button
            type="button"
            onClick={dismiss}
            className="absolute right-2 top-2 rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white sm:static sm:shrink-0"
            aria-label="Dismiss Christmas reward alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
