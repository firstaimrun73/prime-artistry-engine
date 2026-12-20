import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BrandMark } from "@/components/BrandMark";
import { isAdminEmail } from "@/lib/admin-config";
import { isPaidPlan } from "@/lib/policy";
import { resolveAvatarSrc } from "@/lib/avatar-presets";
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
  Aperture,
  Wand2,
  Ticket,
} from "lucide-react";

/**
 * Site chrome: hamburger + brand + sign-in / profile.
 * Organised Create · Account · Help groups.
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
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-foreground transition hover:bg-secondary"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={2} />
          </button>

          <Link
            to="/"
            className="notranslate absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5"
            translate="no"
            aria-label="Motio2edit home"
          >
            <BrandMark />
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {!user && (
              <Button
                size="sm"
                variant="ghost"
                className="hidden rounded-full px-3 text-xs sm:inline-flex"
                onClick={() => go("/instant-photoshopper")}
              >
                Photoshopper
              </Button>
            )}
            {user ? (
              <Link
                to="/profile"
                className="flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition hover:bg-secondary"
                aria-label="Profile and credits"
              >
                <Avatar className="h-9 w-9 border border-border/50">
                  <AvatarImage src={avatarSrc} alt="" />
                  <AvatarFallback className="text-xs">
                    {(profile?.display_name || profile?.email || "U").slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-[11px] font-bold leading-none text-[#FF6A1A] tabular-nums">
                  {credits != null ? credits : "\u2014"}
                </span>
              </Link>
            ) : (
              <Button
                size="sm"
                className="rounded-full bg-[#FF6A1A] px-4 hover:bg-[#FF7A2E]"
                onClick={() =>
                  navigate({ to: "/auth", search: { mode: "signin", redirect: "/" } })
                }
              >
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            aria-label="Close menu"
            onClick={close}
          />
          <aside className="relative z-10 flex h-full w-[min(100%,20rem)] flex-col border-r border-border bg-background shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold">Menu</span>
              <button
                type="button"
                onClick={close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl hover:bg-secondary"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-3">
              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Create
              </p>
              <DrawerLink
                icon={Aperture}
                label="Instant Photoshopper"
                onClick={() => go("/instant-photoshopper")}
              />
              <DrawerLink icon={Sparkles} label="AI Studio" onClick={() => go("/studio")} />
              <DrawerLink
                icon={Wand2}
                label="Maluto AI"
                onClick={() => go("/studio/image/auto-edit")}
              />

              <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Account
              </p>
              <DrawerLink
                icon={User}
                label="Profile"
                onClick={() => go(user ? "/profile" : "/auth")}
              />
              <DrawerLink
                icon={Ticket}
                label="My tickets"
                onClick={() => go(user ? "/tickets" : "/auth")}
              />
              <DrawerLink icon={Crown} label="Pricing" onClick={() => go("/pricing")} />
              {paid && (
                <DrawerLink icon={LayoutGrid} label="History" onClick={() => go("/history")} />
              )}

              <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Help
              </p>
              <DrawerLink icon={HelpCircle} label="FAQ" onClick={() => go("/faq")} />
              <DrawerLink icon={LifeBuoy} label="Support" onClick={() => go("/support")} />
              {admin && (
                <DrawerLink icon={ShieldCheck} label="Admin" onClick={() => go("/admin")} />
              )}
            </nav>

            <div className="border-t border-border p-4">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Motio2edit — professional photo editing and AI creative tools.
              </p>
              {!user && (
                <Button
                  className="mt-3 w-full rounded-xl bg-[#FF6A1A] hover:bg-[#FF7A2E]"
                  onClick={() => go("/auth")}
                >
                  Get started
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
