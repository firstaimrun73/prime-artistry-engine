import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { listPublicFeedback, type PublicFeedback } from "@/lib/feedback.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/feedback")({
  head: () =>
    pageHead({
      title: "What our users say — Motio2edit",
      description: "Feedback from Motio2edit users.",
      path: "/feedback",
      noindex: true,
    }),
  component: FeedbackPage,
});

const STARS = (n: number) => "⭐".repeat(n);

export function FeedbackCard({ f }: { f: PublicFeedback }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="text-lg">{STARS(f.rating)}</div>
      <p className="mt-3 text-sm text-foreground">
        {f.message.length > 150 ? `${f.message.slice(0, 150)}…` : f.message}
      </p>
      <p className="mt-3 text-xs text-muted-foreground">{f.display_name || "User"}</p>
    </div>
  );
}

function FeedbackPage() {
  const listFn = useServerFn(listPublicFeedback);
  const { data, isLoading } = useQuery({
    queryKey: ["public-feedback"],
    queryFn: () => listFn(),
  });

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold">What our users say</h1>
        <p className="mt-2 text-sm text-muted-foreground">Public feedback shared with Motio2edit.</p>
        {isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading…</p>}
        <div className="mt-6 grid gap-4">
          {(data || []).map((f) => (
            <FeedbackCard key={f.id} f={f} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
