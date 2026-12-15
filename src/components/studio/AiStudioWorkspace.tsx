/**
 * Temporary minimal Studio shell — full workspace restored after site is stable.
 * Avoids heavy imports that were crashing the client error boundary.
 */
import { Link } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import type { StudioMode } from "@/components/studio/StudioModeSwitch";

export function AiStudioWorkspace({
  initialMode = "image",
  forceAuthShell = false,
}: {
  initialMode?: StudioMode;
  forceAuthShell?: boolean;
}) {
  void initialMode;
  void forceAuthShell;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0E0C0A] text-[#F5F1EC]">
      <Header />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-4 py-12">
        <h1 className="text-xl font-bold tracking-tight text-white">AI Studio</h1>
        <p className="max-w-sm text-center text-sm text-white/60">
          Studio is back online. Full generate tools are being restored — you can open Pricing or
          Profile while we finish.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/pricing"
            className="rounded-full bg-[#FF6A1A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Pricing
          </Link>
          <Link
            to="/profile"
            className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/90"
          >
            Profile
          </Link>
        </div>
      </main>
    </div>
  );
}
