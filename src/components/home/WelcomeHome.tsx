/**
 * Pre-login marketing homepage only (guests).
 * Instant Photoshopper primary · AI Studio secondary.
 * Does not import AiStudioWorkspace.
 *
 * Images: Unsplash License (https://unsplash.com/license) — illustrative, not customer results.
 */
import { Link } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import {
  Aperture,
  ArrowRight,
  ImagePlus,
  MessageSquareText,
  Shield,
  Sparkles,
  Timer,
  Users,
  Wand2,
} from "lucide-react";

/** Matched Unsplash samples — titles align with the service shown. */
const SHOWCASE = [
  {
    title: "Portrait retouching",
    caption: "Natural skin polish and balanced light",
    src: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1000&q=80",
    tag: "Retouch",
  },
  {
    title: "Old photo restoration",
    caption: "Repair faded, scratched or damaged memories",
    src: "https://images.unsplash.com/photo-1561214115-f2f9236959e9?auto=format&fit=crop&w=1000&q=80",
    tag: "Restore",
  },
  {
    title: "Remove unwanted objects",
    caption: "Clean distractions while keeping your subject",
    src: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1000&q=80",
    tag: "Cleanup",
  },
  {
    title: "Background change",
    caption: "Isolate the subject or place a new background",
    src: "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=1000&q=80",
    tag: "Background",
  },
  {
    title: "Family & memory photos",
    caption: "Careful edits that keep faces natural",
    src: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1000&q=80",
    tag: "Memory",
  },
  {
    title: "Product photo cleanup",
    caption: "Clean product shots for shops and listings",
    src: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80",
    tag: "Product",
  },
] as const;

const STEPS = [
  {
    icon: ImagePlus,
    title: "Upload your photos",
    body: "Add one or several photographs.",
  },
  {
    icon: MessageSquareText,
    title: "Tell us what you need",
    body: "Choose simple options and describe the result in everyday words.",
  },
  {
    icon: Users,
    title: "Our team coordinates the work",
    body: "Admin reviews your request and assigns a professional Photoshopper.",
  },
  {
    icon: Aperture,
    title: "Receive your edited photos",
    body: "Completed files are delivered to you when the job is done.",
  },
] as const;

export function WelcomeHome() {
  return (
    <div className="min-h-[100dvh] bg-[#0E0C0A] text-[#F5F1EC]">
      <Header />

      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,106,26,0.18),_transparent_55%)]" />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF6A1A]">
                Professional photo editing · Motio2edit
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
                Your Photos. Our Professional Touch.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
                Real human Photoshop professionals restore, clean up and refine your photos. No
                design skills needed — upload and tell us what you want. Or explore AI Studio for
                AI image and video creation.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  asChild
                  size="lg"
                  className="h-12 rounded-full bg-[#FF6A1A] px-7 text-base font-semibold text-white hover:bg-[#FF7A2E]"
                >
                  <Link to="/instant-photoshopper">
                    Start Instant Photoshopper
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/20 bg-white/5 px-7 text-base text-white hover:bg-white/10"
                >
                  <Link to="/studio">Explore AI Studio</Link>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-3 text-xs text-white/55">
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Shield className="h-3.5 w-3.5 text-[#FF6A1A]" /> No account required to start
                </li>
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Timer className="h-3.5 w-3.5 text-[#FF6A1A]" /> Free standard queue available
                </li>
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Users className="h-3.5 w-3.5 text-[#FF6A1A]" /> Human editors
                </li>
              </ul>
            </div>

            <div className="relative">
              <div className="grid grid-cols-2 gap-3">
                <div className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                  <img
                    src="https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80"
                    alt="Portrait sample for professional retouching"
                    className="aspect-[3/4] w-full object-cover object-center"
                    loading="eager"
                  />
                </div>
                <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                  <img
                    src="https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80"
                    alt="Family photo sample for memory restoration"
                    className="aspect-[3/4] w-full object-cover object-center"
                    loading="eager"
                  />
                </div>
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-white/35">
                Sample photos via{" "}
                <a
                  href="https://unsplash.com/license"
                  className="underline hover:text-white/55"
                  target="_blank"
                  rel="noreferrer"
                >
                  Unsplash License
                </a>
                . Illustrative only — not Motio2edit customer results.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF6A1A]">
              Instant Photoshopper
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              What our professionals can help with
            </h2>
            <p className="mt-3 text-sm text-white/60">
              Restoration, cleanup, retouching, backgrounds and product photos — coordinated by
              our team.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE.map((item) => (
              <figure
                key={item.title}
                className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/40">
                  <img
                    src={item.src}
                    alt={item.caption}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                    loading="lazy"
                  />
                  <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/90 backdrop-blur">
                    {item.tag}
                  </span>
                </div>
                <figcaption className="p-4">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-white/50">{item.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-8">
            <Button asChild size="lg" className="rounded-full bg-[#FF6A1A] px-7 hover:bg-[#FF7A2E]">
              <Link to="/instant-photoshopper">
                Start Instant Photoshopper
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="border-y border-white/10 bg-white/[0.02]">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How it works</h2>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              A real human workflow — not automated AI generation.
            </p>
            <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="rounded-2xl border border-white/10 bg-[#0E0C0A]/80 p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6A1A]/15 text-[#FF6A1A]">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                    Step {i + 1}
                  </p>
                  <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">Simple to start</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/60">
            You can submit on the <strong className="text-white/80">free standard queue</strong>{" "}
            (slower; accepted according to capacity;{" "}
            <strong className="text-white/80">no under-30-minute delivery</strong>). Optional paid
            priority is explained only when you choose a paid option inside Instant Photoshopper —
            with the full total shown before payment.
          </p>
          <div className="mt-8">
            <Button asChild className="rounded-full bg-[#FF6A1A] px-6 hover:bg-[#FF7A2E]">
              <Link to="/instant-photoshopper">
                Start Instant Photoshopper
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="border-t border-white/10 bg-gradient-to-b from-white/[0.03] to-transparent">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                <Sparkles className="h-3.5 w-3.5 text-[#FF6A1A]" /> Also available
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                AI Studio — Create with AI
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/60">
                Image and video creation with AI — separate from human Instant Photoshopper jobs.
              </p>
              <Button
                asChild
                variant="outline"
                className="mt-6 rounded-full border-white/20 bg-white/5 hover:bg-white/10"
              >
                <Link to="/studio">
                  <Wand2 className="mr-2 h-4 w-4" />
                  Explore AI Studio
                </Link>
              </Button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <img
                src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80"
                alt="Abstract creative visual for AI Studio"
                className="aspect-[16/10] w-full object-cover object-center"
                loading="lazy"
              />
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 px-4 py-8 text-center text-xs text-white/35">
          <p>© {new Date().getFullYear()} Motio2edit · Professional photo editing & AI Studio</p>
          <p className="mt-2">
            <Link to="/privacy" className="underline hover:text-white/55">
              Privacy
            </Link>
            {" · "}
            <Link to="/support" className="underline hover:text-white/55">
              Support
            </Link>
            {" · "}
            <Link to="/pricing" className="underline hover:text-white/55">
              Pricing
            </Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
