import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CrownBadge } from "@/components/CrownBadge";
import { BrandMark } from "@/components/BrandMark";
import { GoogleLanguageSelect } from "@/components/TranslateWidget";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import { resolveAvatarSrc } from "@/lib/avatar-presets";
import type { PlanId } from "@/lib/plans";
import { Coins, ShieldCheck, Menu, X, Languages } from "lucide-react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type NavItem = { to: any; label: string };

const PRIMARY_LINKS: NavItem[] = [
  { to: "/", label: "Circle2edit" },
  { to: "/studio/image/auto-edit", label: "Maluto AI" },
  { to: "/pricing", label: "Plan" },
];

const MENU_LINKS: NavItem[] = [
  { to: "/", label: "Circle2edit" },
  { to: "/studio/image/auto-edit", label: "Maluto AI" },
  { to: "/discover/cinematic-rain-portrait", label: "Discover" },
  { to: "/pricing", label: "Plan" },
  { to: "/settings", label: "Settings" },
];

export function Header() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const admin = isAdminEmail(profile?.email);
  const paid = admin || isPaidPlan(profile?.plan);
  const [menuOpen, setMenuOpen] = useState(false);

  const centerLinks: NavItem[] = user
    ? [
        ...PRIMARY_LINKS,
      ]
    : PRIMARY_LINKS;

  const avatarSrc = resolveAvatarSrc(profile?.avatar_url, profile?.avatar_signed_url, {
    nameOrEmail: profile?.display_name || profile?.email,
    userId: profile?.id || user?.id,
  });

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 lg:max-w-7xl">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link
            to="/"
            className="notranslate flex min-w-0 shrink items-center gap-1.5 sm:gap-2"
            translate="no"
            aria-label="Motio2edit home"
          >
            <BrandMark />
            <span className="hidden text-[10px] font-medium text-muted-foreground sm:inline">
              by Motion2AI
            </span>
          </Link>
        </div>

        <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 md:flex">
          {centerLinks.map((l) => (
            <Link
              key={`${l.to}-${l.label}`}
              to={l.to}
              activeProps={{ className: "bg-secondary/80 text-foreground" }}
              className="rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:px-2.5 xl:px-3"
            >
              {l.label}
            </Link>
          ))}
          {user && admin && (
            <Link
              to="/admin"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-secondary"
            >
              <ShieldCheck className="h-4 w-4" /> Admin
            </Link>
          )}
          <button
            type="button"
            className="ml-1 grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            aria-label="More"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Menu className="h-5 w-5" />
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {user ? <GoogleLanguageSelect /> : null}

          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate({ to: "/dashboard" })}
                className="hidden items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs font-semibold text-foreground sm:inline-flex"
              >
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                {(profile?.credits ?? 0).toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/dashboard" })}
                className="relative rounded-full ring-offset-2 ring-offset-background transition hover:ring-2 hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                aria-label="Open dashboard"
                title="Dashboard"
              >
                <Avatar className="h-9 w-9 border border-border transition hover:opacity-90">
                  <AvatarImage src={avatarSrc} alt="" />
                  <AvatarFallback className="bg-secondary p-0 overflow-hidden">
                    {avatarSrc ? (
                      <img src={avatarSrc} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xs font-semibold">·</span>
                    )}
                  </AvatarFallback>
                </Avatar>
                {isPaidPlan(profile?.plan) && (
                  <span className="absolute -right-1 -top-1 pointer-events-none">
                    <CrownBadge plan={(profile?.plan as PlanId) ?? "free"} />
                  </span>
                )}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 px-2.5 text-sm sm:px-3"
                onClick={() =>
                  navigate({ to: "/auth", search: { mode: "signin", redirect: undefined } })
                }
              >
                Sign in
              </Button>
              <Button
                size="sm"
                className="h-9 px-2.5 text-sm sm:px-3"
                onClick={() =>
                  navigate({ to: "/auth", search: { mode: "signup", redirect: undefined } })
                }
              >
                Get started
              </Button>
            </div>
          )}
        </div>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/30 md:bg-transparent"
            aria-label="Close menu overlay"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute left-0 right-0 top-16 z-50 border-b border-border bg-background/95 shadow-lg backdrop-blur md:left-auto md:right-4 md:top-[4.25rem] md:w-72 md:rounded-2xl md:border">
            <nav className="mx-auto flex max-w-6xl flex-col gap-0.5 p-3 lg:max-w-7xl" aria-label="Secondary">
              {MENU_LINKS.map((l) => (
                <Link
                  key={`${l.to}-${l.label}`}
                  to={l.to}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary"
                >
                  {l.label}
                </Link>
              ))}
              <div className="mt-1 border-t border-border pt-2">
                <div className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground">
                  <Languages className="h-4 w-4 text-muted-foreground" />
                  <span className="flex-1">Language</span>
                  {user ? (
                    <GoogleLanguageSelect />
                  ) : (
                    <span className="text-xs text-muted-foreground">Sign in to change</span>
                  )}
                </div>
              </div>
              {user && admin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-primary transition hover:bg-secondary"
                >
                  Admin
                </Link>
              )}
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
