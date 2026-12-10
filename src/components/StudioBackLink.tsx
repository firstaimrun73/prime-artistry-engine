import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/" as const, label: "Discover" },
  { to: "/studio" as const, label: "Image Studio" },
  { to: "/pricing" as const, label: "Pricing" },
  { to: "/studio/image/auto-edit" as const, label: "Maluto AI" },
  { to: "/profile" as const, label: "Profile" },
  { to: "/dashboard" as const, label: "Dashboard" },
  { to: "/features" as const, label: "Features" },
  { to: "/faq" as const, label: "FAQ" },
  { to: "/support" as const, label: "Support" },
];

/**
 * Hamburger opens primary nav (replaces back-arrow on focused studio pages).
 */
export function StudioBackLink({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("relative shrink-0", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-full",
          "border border-border/60 bg-background/50 text-foreground shadow-sm backdrop-blur-md",
          "transition-colors hover:border-[#FF5A1F]/40 hover:bg-[#FF5A1F]/10 hover:text-[#FF5A1F]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F]/35",
        )}
      >
        {open ? <X className="h-4 w-4" strokeWidth={2.25} /> : <Menu className="h-4 w-4" strokeWidth={2.25} />}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default bg-black/40"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <nav
            className="absolute left-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border/60 bg-card/95 py-2 shadow-xl backdrop-blur-xl"
            aria-label="Studio navigation"
          >
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Menu
            </p>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to + item.label}
                to={item.to}
                onClick={() => setOpen(false)}
                className="block px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-[#FF5A1F]/10 hover:text-[#FF5A1F]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
