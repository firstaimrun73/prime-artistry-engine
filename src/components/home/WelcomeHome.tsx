/**
 * Pre-login premium homepage — Instant Photoshopper primary, AI Studio secondary.
 * Does not import or depend on AiStudioWorkspace.
 *
 * Showcase photos: Unsplash License (https://unsplash.com/license) — free commercial use.
 * Captions state these are illustrative samples, not Motio2edit customer results.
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

/** Unsplash CDN — commercially usable under the Unsplash License. */
const U = {
  portrait:
    "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=80",
  restoration:
    "https://images.unsplash.com/photo-1452587922974-1c67e4a4c72d?auto=format&fit=crop&w=900&q=80",
  product:
    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
  background:
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=80",
  family:
    "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80",
  cleanup:
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=80",
  heroLeft:
    "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80",
  heroRight:
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80",
  studio:
    "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
} as const;

const SHOWCASE = [
  {
    title: "Portrait retouching",
    caption: "Natural skin polish and light balance — illustrative sample",
    src: U.portrait,
    tag: "Retouch",
    credit: "Unsplash",
  },
  {
    title: "Photo restoration style",
    caption: "Bring faded or damaged memories back to life — illustrative",
    src: U.restoration,
    tag: "Restore",
    credit: "Unsplash",
  },
  {
    title: "Object & distraction cleanup",
    caption: "Remove unwanted people or objects — illustrative sample",
    src: U.cleanup,
    tag: "Cleanup",
    credit: "Unsplash",
  },
  {
    title: "Background treatment",
    caption: "Isolate subjects or refresh backgrounds — illustrative",
    src: U.background,
    tag: "Background",
    credit: "Unsplash",
  },
  {
    title: "Family & memory photos",
    caption: "Careful edits that keep faces natural — illustrative sample",
    src: U.family,
    tag: "Memory",
    credit: "Unsplash",
  },
  {
    title: "Product presentation",
    caption: "Clean product shots for shops and listings — illustrative",
    src: U.product,
    tag: "Product",
    credit: "Unsplash",
  },
] as const;

const STEPS = [
  {
    icon: ImagePlus,
    title: "Upload your photos",
    body: "Add one or several photographs. You stay in control of what you send.",
  },
  {
    icon: MessageSquareText,
    title: "Tell us what you need",
    body: "Pick simple categories and describe the result in everyday language — no Photoshop skills required.",
  },
  {
    icon: Users,
    title: "Our team coordinates the work",
    body: "Motio2edit admin reviews your request and assigns a professional Photoshopper when capacity allows.",
  },
  {
    icon: Aperture,
    title: "Receive your edited photos",
    body: "Completed files are delivered to you. Express targets apply only when confirmed after review.",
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
                Get your photographs restored, refined and professionally edited by skilled
                Photoshop professionals — or create with AI Studio. No advanced design skills
                required. Upload your photo and tell us what you need.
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
                  <Shield className="h-3.5 w-3.5 text-[#FF6A1A]" /> No account required to submit
                </li>
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Timer className="h-3.5 w-3.5 text-[#FF6A1A]" /> Standard, Priority & Express
                </li>
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Users className="h-3.5 w-3.5 text-[#FF6A1A]" /> Human editors, admin coordinated
                </li>
              </ul>
            </div>

            <div className="relative">
              <div className="grid grid-cols-2 gap-3">
                <img
                  src={U.heroLeft}
                  alt="Professional portrait photography sample illustrating retouch quality"
                  className="aspect-[4/5] w-full rounded-2xl border border-white/10 object-cover shadow-2xl"
                  loading="eager"
                />
                <img
                  src={U.heroRight}
                  alt="Portrait sample illustrating refined professional photo presentation"
                  className="mt-8 aspect-[4/5] w-full rounded-2xl border border-white/10 object-cover shadow-2xl"
                  loading="eager"
                />
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-white/35">
                Hero and showcase photos via{" "}
                <a
                  href="https://unsplash.com/license"
                  className="underline hover:text-white/55"
                  target="_blank"
                  rel="noreferrer"
                >
                  Unsplash License
                </a>{" "}
                (free commercial use). Illustrative samples — not Motio2edit customer results.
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
              Manual Photoshop work coordinated by the Motio2edit team — restoration, cleanup,
              retouching, backgrounds and product shots.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE.map((item) => (
              <figure
                key={item.title}
                className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]"
              >
                <div className="relative aspect-[16/11] overflow-hidden">
                  <img
                    src={item.src}
                    alt={item.caption}
                    className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/90 backdrop-blur">
                    {item.tag}
                  </span>
                </div>
                <figcaption className="p-4">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-white/50">{item.caption}</p>
                  <p className="mt-2 text-[10px] text-white/30">Photo: {item.credit}</p>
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
              A real human workflow — Instant Photoshopper is not automated AI generation.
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
          <h2 className="text-2xl font-semibold tracking-tight">Clear pricing options</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/60">
            Totals use the server quote before payment. Complex work may cost more after admin
            review. Under-30-minute delivery is a target for confirmed express jobs — not a blanket
            guarantee.
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h3 className="text-lg font-semibold">Standard</h3>
              <p className="mt-1 text-2xl font-semibold text-white">Free to submit</p>
              <ul className="mt-4 space-y-2 text-sm text-white/55">
                <li>Slower queue</li>
                <li>No express delivery promise</li>
                <li>Accepted according to capacity</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[#FF6A1A]/40 bg-[#FF6A1A]/10 p-6">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#FF6A1A]">
                Popular paid path
              </p>
              <h3 className="mt-1 text-lg font-semibold">Priority</h3>
              <p className="mt-1 text-2xl font-semibold text-[#FF6A1A]">From $4.99 / photo</p>
              <p className="mt-1 text-xs text-white/50">$3.99 base × 1.25 priority rate</p>
              <ul className="mt-4 space-y-2 text-sm text-white/70">
                <li>Higher place in the paid queue</li>
                <li>Complex edits can cost more</li>
                <li>Work starts after verified payment</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h3 className="text-lg font-semibold">Express</h3>
              <p className="mt-1 text-2xl font-semibold text-white">From $6.98 / photo</p>
              <p className="mt-1 text-xs text-white/50">$3.99 base × 1.75 rush rate</p>
              <ul className="mt-4 space-y-2 text-sm text-white/55">
                <li>Priority handling with rush charge</li>
                <li>Under-30-minute target only when confirmed</li>
                <li>Depends on admin capacity</li>
              </ul>
            </div>
          </div>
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
                <Sparkles className="h-3.5 w-3.5 text-[#FF6A1A]" /> Second service
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                AI Studio — Create and transform with AI
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/60">
                Bring your ideas to life with AI-powered image and video creation. Generate,
                restyle and explore looks in Motio2edit Studio — separate from human Instant
                Photoshopper jobs.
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
            <img
              src={U.studio}
              alt="Abstract creative visual representing AI Studio image generation"
              className="aspect-[16/10] w-full rounded-2xl border border-white/10 object-cover"
              loading="lazy"
            />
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
          <p className="mt-2 text-[10px] text-white/25">
            Showcase imagery under the Unsplash License — not customer project results.
          </p>
        </footer>
      </main>
    </div>
  );
}
