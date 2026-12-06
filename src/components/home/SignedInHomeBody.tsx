import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Image as ImageIcon,
  ArrowRight,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import type { PlanId } from "@/lib/plans";
import { isPaidPlan } from "@/lib/policy";
import { AutoEditHomeCard } from "@/components/home/AutoEditHomeCard";
import { DirectLinkAd, ResponsiveBanner } from "@/components/ads";
import { MalutoHomeHint } from "@/components/home/MalutoHomeHint";
import { Button } from "@/components/ui/button";

function authRedirectSearch(path: string) {
  return { redirect: path, mode: "signin" as const };
}

/**
 * Simple-mode homepage body.
 * Two clear primary products: Image Studio and Maluto AI.
 * Guides users who don't know editing. Reuses existing visual design.
 */
export function SignedInHomeBody() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = isAdminEmail(profile?.email);
  const signedIn = !!user;

  const planId = (profile?.plan ?? "free") as PlanId;
  const paid = signedIn && (isAdmin || isPaidPlan(planId));

  const goProtected = (path: string) => {
    if (!signedIn) {
      navigate({ to: "/auth", search: authRedirectSearch(path) });
      return;
    }
    navigate({ to: path as never });
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-24 sm:pt-6 md:max-w-7xl md:pb-12">
      {signedIn ? <MalutoHomeHint /> : null}

      {/* Hero guidance for non-editors */}
      <section className="mb-6 text-center sm:mb-8" aria-label="What you can do">
        <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl md:text-3xl">
          Two powerful tools. One simple place.
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
          No experience needed. Choose what you want to do — we guide you the rest of the way.
        </p>
      </section>

      {/* Primary product cards */}
      <section className="grid gap-4 sm:grid-cols-2 sm:gap-5" aria-label="Primary products">
        {/* Image Studio card */}
        <button
          type="button"
          onClick={() => goProtected("/editor")}
          className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary/40 hover:shadow-md active:scale-[0.99]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ImageIcon className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold tracking-tight">Image Studio</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Edit, enhance, restyle, remove backgrounds, and create new images with AI. Perfect for everyday photo improvements.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            Open Image Studio
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </button>

        {/* Maluto AI highlight — keep existing restore card below for the animation */}
        <button
          type="button"
          onClick={() => goProtected("/studio/image/auto-edit")}
          className="group relative flex flex-col overflow-hidden rounded-2xl border border-red-200/60 bg-gradient-to-br from-white to-rose-50 p-5 text-left shadow-sm transition hover:border-red-300 hover:shadow-md active:scale-[0.99] dark:from-zinc-900 dark:to-rose-950/30"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-red-600/10 text-red-600">
            <Wand2 className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold tracking-tight">Maluto AI</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            One-click photo restoration. Bring faded, damaged, or old memories back to life automatically.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-red-600">
            Restore a photo
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </button>
      </section>

      {/* Maluto before/after restore card with animation */}
      <AutoEditHomeCard />

      {!paid ? <ResponsiveBanner placement="home-tools" className="mt-6 mb-2" /> : null}

      {/* Simple next steps */}
      <section className="mt-8 rounded-2xl border border-border bg-muted/30 p-5 sm:p-6" aria-label="How it works">
        <h3 className="text-sm font-bold uppercase tracking-wide text-primary">How it works</h3>
        <ol className="mt-3 space-y-3 text-sm text-muted-foreground">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">1</span>
            <span><strong className="text-foreground">Choose a tool</strong> — Image Studio for creative edits, or Maluto AI for automatic restoration.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">2</span>
            <span><strong className="text-foreground">Upload your photo</strong> — We handle the rest. No complicated settings required.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">3</span>
            <span><strong className="text-foreground">Download the result</strong> — Ready for social, print, or sharing with family.</span>
          </li>
        </ol>
      </section>

      {/* Pricing CTA */}
      <section className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-6 text-center sm:mt-8">
        <Sparkles className="h-6 w-6 text-primary" />
        <h3 className="text-base font-bold sm:text-lg">Need more credits or premium quality?</h3>
        <p className="max-w-md text-sm text-muted-foreground">
          Upgrade for higher quality, faster results, and more creative freedom.
        </p>
        <Button
          size="lg"
          className="mt-1"
          onClick={() => navigate({ to: "/pricing" })}
        >
          View Pricing & Upgrade
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </section>

      {!paid ? <DirectLinkAd placement="home-upper" variant="compact" /> : null}

      {!paid ? <ResponsiveBanner placement="home-lower" className="mt-6" /> : null}
    </main>
  );
}
