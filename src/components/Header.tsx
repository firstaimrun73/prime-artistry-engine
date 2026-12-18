import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CrownBadge } from "@/components/CrownBadge";
import { BrandMark } from "@/components/BrandMark";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import { resolveAvatarSrc } from "@/lib/avatar-presets";
import type { PlanId } from "@/lib/plans";
import {
  Menu,
  X,
  Sparkles,
  Crown,
  User,
  HelpCircle,
  LifeBuoy,
  LayoutGrid,
  ShieldCheck,
  Compass,
  Wand2,
  Aperture,
  MessageSquare,
} from "lucide-react";

/**
 * Minimal premium chrome:
 *  [Hamburger]  Motio2edit  [Profile + credits / Sign in]
 */
export function Header() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const admin = isAdminEmail(profile?.email);
  const paid = admin || isPaidPlan(profile?.plan);

  const avatarSrc = resolveAvatarSrc(profile?.avatar_url, profile?.avatar_signed_url, {
    nameOrEmail: profile?.display_name || profile?.email,
    userId: profile?.id || user?.id,
  });

  const credits =
    typeof profile?.credits === "number" && Number.isFinite(profile.credits)
      ? Math.max(0, Math.floor(profile.credits))
      : null;

  const close = () => setOpen(false);

  const go = (path: string) => {
    close();
    window.location.assign(path);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-foreground transition hover:bg-secondary"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={2} />
          </button>

          <Link
            to="/studio"
            className="notranslate absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5"
            translate="no"
            aria-label="Motio2edit AI Studio"
          >
            <BrandMark />
          </Link>

          <div className="flex shrink-0 items-center">
            {user ? (
              <button
                type="button"
                onClick={() => navigate({ to: "/profile" })}
                className="relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-0.5 transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Profile"
                title="Profile"
              >
                <span className="relative">
                  <Avatar className="h-9 w-9 border border-border">
                    <AvatarImage src={avatarSrc} alt="" />
                    <AvatarFallback className="bg-secondary text-xs font-semibold">
                      {(profile?.display_name || profile?.email || "U").slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {isPaidPlan(profile?.plan) && (
                    <span className="pointer-events-none absolute -right-1 -top-1">
                      <CrownBadge plan={(profile?.plan as PlanId) ?? "free"} />
                    </span>
                  )}
                </span>
                {credits !== null && (
                  <span className="text-[10px] font-semibold leading-none text-[#FF6A1A] tabular-nums">
                    {credits}
                  </span>
                )}
              </button>
            ) : (
              <Button
                size="sm"
                className="h-9 rounded-full px-3 text-sm font-semibold"
                onClick={() =>
                  navigate({ to: "/auth", search: { mode: "signin", redirect: "/studio" } })
                }
              >
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            aria-label="Close menu"
            onClick={close}
          />
          <aside className="absolute left-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col border-r border-border bg-background shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-bold tracking-tight">
                Motio<span className="text-orange-500">2</span>edit
              </span>
              <button
                type="button"
                onClick={close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="px-4 pt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              AI creative workspace
            </p>

            <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-3">
              <DrawerLink icon={Sparkles} label="AI Studio" onClick={() => go("/studio")} />
              <DrawerLink icon={Compass} label="Discover" onClick={() => go("/discover")} />
              <DrawerLink icon={Aperture} label="Instant Photoshopper" onClick={() => go("/photoshopper")} />
              <DrawerLink icon={MessageSquare} label="Instant Prompt" onClick={() => go("/instant-prompt")} />
              <DrawerLink icon={Crown} label="Pricing & upgrade" onClick={() => go("/pricing")} />
              <DrawerLink
                icon={User}
                label="Profile"
                onClick={() => go(user ? "/profile" : "/auth")}
              />
              <div className="my-2 border-t border-border" />
              <DrawerLink icon={Wand2} label="Maluto AI" onClick={() => go("/studio/image/auto-edit")} />
              {paid && <DrawerLink icon={LayoutGrid} label="History" onClick={() => go("/history")} />}
              <DrawerLink icon={HelpCircle} label="FAQ" onClick={() => go("/faq")} />
              <DrawerLink icon={LifeBuoy} label="Support" onClick={() => go("/support")} />
              {admin && (
                <>
                  <DrawerLink icon={ShieldCheck} label="Admin" onClick={() => go("/admin")} />
                  <DrawerLink icon={Aperture} label="Photoshopper admin" onClick={() => go("/admin/photoshopper")} />
                </>
              )}
            </nav>

            <div className="border-t border-border p-4">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Motio2edit — turn text or images into videos with sound, restyle clips, and enhance
                photos online.
              </p>
              {!user && (
                <Button className="mt-3 w-full rounded-xl" onClick={() => go("/auth")}>
                  Sign in to create
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function DrawerLink({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Sparkles;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground transition hover:bg-secondary"
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      {label}
    </button>
  );
}
