/**
 * Pre-login marketing homepage only (guests).
 * Instant Photoshopper primary · AI Studio secondary.
 * Does not import AiStudioWorkspace.
 *
 * Images: Motio2edit-owned assets (assets.motio2edit.com/generated).
 */
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Aperture,
  ArrowRight,
  Clock3,
  Sparkles,
  Timer,
  Users,
  Wand2,
} from "lucide-react";

const BASE = "https://assets.motio2edit.com/generated";

export function WelcomeHome() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0B0F] text-white">
      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,106,26,0.18),_transparent_55%)]" />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF6A1A]">
                <Aperture className="h-3.5 w-3.5" /> Professional photo editing
              </p>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                Instant Photoshopper
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
                Human photo editing for portraits, products, and memories. Submit your photos,
                describe what you need, and receive professional results — separate from AI generation.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild className="rounded-full bg-[#FF6A1A] px-5 text-white hover:bg-[#ff7a33]">
                  <Link to="/instant-photoshopper">
                    Start Instant Photoshopper
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="rounded-full border-white/20 bg-white/5 hover:bg-white/10">
                  <Link to="/studio">
                    <Wand2 className="mr-2 h-4 w-4" />
                    Open AI Studio
                  </Link>
                </Button>
              </div>
              <ul className="mt-6 flex flex-wrap gap-2 text-[11px] text-white/70">
                <li className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                  <Clock3 className="h-3.5 w-3.5 text-[#FF6A1A]" /> Fast turnaround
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
                    src={`${BASE}/IMG_20261226_040204.jpg`}
                    alt="Portrait sample for professional retouching"
                    className="aspect-[3/4] w-full object-cover object-center"
                    loading="eager"
                  />
                </div>
                <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                  <img
                    src={`${BASE}/IMG_20261226_040329.jpg`}
                    alt="Family photo sample for memory restoration"
                    className="aspect-[3/4] w-full object-cover object-center"
                    loading="eager"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF6A1A]">
              Instant Photoshopper
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Human editing, not AI guessing
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/60">
              Upload your photos, describe the result you want, and work with a professional editor.
              Pricing and priority is explained only when you choose a paid option inside Instant Photoshopper —
              never demotivating admin copy on the landing page.
            </p>
            <Button asChild className="mt-6 rounded-full bg-[#FF6A1A] text-white hover:bg-[#ff7a33]">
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
                Image, Video, and 3D creation with AI — separate from human Instant Photoshopper jobs.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium text-white/70">
                <li className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">Image Studio</li>
                <li className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">Video Studio</li>
                <li className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-violet-200">3D Studio</li>
              </ul>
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
                src={`${BASE}/IMG_20261226_040218.jpg`}
                alt="Creative visual for AI Studio"
                className="aspect-[16/10] w-full object-cover object-center"
                loading="lazy"
              />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" data-home-samples="1">
          <div className="mb-6 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF6A1A]">Creative samples</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Made for real workflows</h2>
            <p className="mt-2 text-sm text-white/55">Motio2edit sample visuals — illustrative previews for Instant Photoshopper, Image, Video, and 3D Studio.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 md:gap-3">
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040204.jpg`} alt="Portrait retouch sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Instant Photoshopper</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040329.jpg`} alt="Portrait sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Instant Photoshopper</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040251.jpg`} alt="AI image sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Image Studio</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040307.jpg`} alt="AI image sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Image Studio</figcaption>
            </figure>
            <figure className="col-span-2 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040218.jpg`} alt="Cinematic video still" className="aspect-video w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Video Studio</figcaption>
            </figure>
            <figure className="col-span-2 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040317.jpg`} alt="Video style sample" className="aspect-video w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Video Studio</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040345.jpg`} alt="Creative still" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Image Studio</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040507.jpg`} alt="Portrait edit sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Instant Photoshopper</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040621.jpg`} alt="Studio still" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">3D / product look</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040537.jpg`} alt="Close portrait" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Instant Photoshopper</figcaption>
            </figure>
            <figure className="col-span-2 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040635.jpg`} alt="Wide cinematic sample" className="aspect-video w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Video Studio</figcaption>
            </figure>
            <figure className="col-span-2 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040645.jpg`} alt="Wide creative sample" className="aspect-video w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Video Studio</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040433.jpg`} alt="Creative sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Image Studio</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              <img src={`${BASE}/IMG_20261226_040411.jpg`} alt="Portrait sample" className="aspect-[4/5] w-full object-cover object-center" loading="lazy" />
              <figcaption className="px-2 py-1.5 text-[10px] text-white/45">Instant Photoshopper</figcaption>
            </figure>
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
