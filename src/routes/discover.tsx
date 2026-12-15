import { createFileRoute, Link } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/discover")({
  head: () =>
    pageHead({
      title: `Discover — ${SITE_NAME}`,
      description: "Explore sample AI image and video results from Motio2edit Studio.",
      path: "/discover",
    }),
  component: DiscoverPage,
});

const ITEMS = [
  {
    id: "1",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=600&fit=crop&q=80",
    title: "Landscape enhance",
  },
  {
    id: "2",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&h=600&fit=crop&q=80",
    title: "Portrait refine",
  },
  {
    id: "3",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=600&h=600&fit=crop&q=80",
    title: "Fashion still",
  },
  {
    id: "4",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&h=600&fit=crop&q=80",
    title: "Product glow",
  },
  {
    id: "5",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600&h=600&fit=crop&q=80",
    title: "Soft studio light",
  },
  {
    id: "6",
    kind: "image" as const,
    url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&h=600&fit=crop&q=80",
    title: "Natural grade",
  },
];

function DiscoverPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div
      className={cn(
        "min-h-[100dvh]",
        isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
      )}
    >
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Discover</h1>
            <p
              className={cn(
                "mt-1 text-sm",
                isDark ? "text-white/55" : "text-muted-foreground",
              )}
            >
              Sample looks and styles. Open Studio to create your own.
            </p>
          </div>
          <Link
            to="/studio"
            className="shrink-0 rounded-full bg-[#FF6A1A] px-4 py-2 text-sm font-semibold text-white"
          >
            Open Studio
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                window.location.assign("/studio");
              }}
              className={cn(
                "group overflow-hidden rounded-2xl border text-left",
                isDark
                  ? "border-white/10 bg-black/30"
                  : "border-border bg-card shadow-sm",
              )}
            >
              <div className="aspect-square overflow-hidden">
                <img
                  src={item.url}
                  alt={item.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  loading="lazy"
                />
              </div>
              <div className="px-2.5 py-2">
                <p
                  className={cn(
                    "text-xs font-medium",
                    isDark ? "text-white/80" : "text-foreground",
                  )}
                >
                  {item.title}
                </p>
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
