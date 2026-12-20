/**
 * Instant Photoshopper — professional human photo-editing service (not AI).
 * Multi-step guest-friendly flow. Paid jobs require server-verified PayPal capture.
 */
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  submitPhotoshopperRequest,
  quotePhotoshopperUsd,
  createPhotoshopperPaypalOrder,
  capturePhotoshopperPaypalPayment,
} from "@/lib/photoshopper.functions";
import { getPaypalClientId } from "@/lib/payments.handlers";
import { supabase } from "@/integrations/supabase/client";
import {
  Check,
  ChevronRight,
  ImagePlus,
  Loader2,
  Shield,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/instant-photoshopper")({
  head: () =>
    pageHead({
      title: `Instant Photoshopper — Professional Photo Editing — ${SITE_NAME}`,
      description:
        "Submit photos for professional human Photoshop editing. Free standard queue or priority paid service.",
      path: "/instant-photoshopper",
    }),
  component: InstantPhotoshopperPage,
});

const CATEGORIES: { id: string; label: string; help: string }[] = [
  { id: "restore_old", label: "Restore my old photo", help: "Fix fading, scratches, tears or age damage." },
  { id: "remove_objects", label: "Remove unwanted objects or people", help: "Clean up distractions while keeping the main subject." },
  { id: "background", label: "Remove or change background", help: "Isolate the subject or place them on a new background." },
  { id: "improve_quality", label: "Improve my photo quality", help: "Sharpen, brighten and clean up a soft or dark photo." },
  { id: "portrait_retouch", label: "Professional portrait retouching", help: "Natural skin and portrait polish — not a full face swap." },
  { id: "product", label: "Product photo editing", help: "Clean product shots for shops or listings." },
  { id: "clothing_details", label: "Change clothing or other details", help: "Adjust outfits, colours or small scene details." },
  { id: "not_sure", label: "I don't know what to choose", help: "Just describe what you want in plain language below." },
  { id: "custom", label: "Something else", help: "Any other edit — explain it in the description." },
];

const EXAMPLE_PROMPTS = [
  "Please remove the person in the background, improve the lighting and keep my face looking natural.",
  "This is an old family photo. Please restore the faded colours and fix the scratches carefully.",
  "Remove the background and make it clean white for my product listing.",
];

type LocalPhoto = { id: string; file: File; preview: string };
type ServiceType = "standard_free" | "priority" | "express";
const STEPS = ["Photos", "Edits", "Details", "Turnaround", "Review"] as const;

declare global {
  interface Window {
    paypal?: any;
  }
}

function InstantPhotoshopperPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const submitFn = useServerFn(submitPhotoshopperRequest);
  const createOrderFn = useServerFn(createPhotoshopperPaypalOrder);
  const captureFn = useServerFn(capturePhotoshopperPaypalPayment);
  const paypalClientIdFn = useServerFn(getPaypalClientId);
  const fileRef = useRef<HTMLInputElement>(null);
  const refFileRef = useRef<HTMLInputElement>(null);
  const paypalRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [refs, setRefs] = useState<LocalPhoto[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [fullName, setFullName] = useState(profile?.display_name || "");
  const [email, setEmail] = useState(profile?.email || "");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [serviceType, setServiceType] = useState<ServiceType>("standard_free");
  const [busy, setBusy] = useState(false);
  const [doneCode, setDoneCode] = useState<string | null>(null);
  const [pendingPay, setPendingPay] = useState<{
    ticketId: string;
    code: string;
    amountUSD: number;
  } | null>(null);
  const [paypalReady, setPaypalReady] = useState(false);

  useEffect(() => {
    if (profile?.display_name && !fullName) setFullName(profile.display_name);
    if (profile?.email && !email) setEmail(profile.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.display_name, profile?.email]);

  const quote = useMemo(
    () => quotePhotoshopperUsd({ photoCount: Math.max(photos.length, 1), serviceType }),
    [photos.length, serviceType],
  );

  const addFiles = useCallback((list: FileList | null, kind: "photo" | "ref") => {
    if (!list?.length) return;
    const incoming = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (!incoming.length) {
      toast.error("Please choose image files only.");
      return;
    }
    const mapped: LocalPhoto[] = [];
    for (const file of incoming) {
      if (file.size > 25 * 1024 * 1024) {
        toast.error(`${file.name} is over 25 MB.`);
        continue;
      }
      mapped.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }
    if (kind === "photo") setPhotos((prev) => [...prev, ...mapped].slice(0, 20));
    else setRefs((prev) => [...prev, ...mapped].slice(0, 10));
  }, []);

  const removePhoto = (id: string, kind: "photo" | "ref") => {
    const setter = kind === "photo" ? setPhotos : setRefs;
    setter((prev) => {
      const hit = prev.find((p) => p.id === id);
      if (hit?.preview.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(hit.preview);
        } catch {
          /* ignore */
        }
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const toggleCategory = (id: string) => {
    setCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : prev.length >= 10 ? prev : [...prev, id],
    );
  };

  const canNext = () => {
    if (step === 0) return photos.length >= 1;
    if (step === 1) return categories.length >= 1;
    if (step === 2) {
      const d = description.trim();
      return (
        d.length >= 20 &&
        d.length <= 2000 &&
        fullName.trim().length >= 2 &&
        /\S+@\S+\.\S+/.test(email.trim())
      );
    }
    return true;
  };

  const uploadAll = async (items: LocalPhoto[], folder: string) => {
    const paths: string[] = [];
    const uid = user?.id || "guest";
    for (const item of items) {
      const safe = item.file.name.replace(/[^\w.\-]+/g, "_").slice(0, 80);
      const path = `instant-photoshopper/${uid}/${folder}/${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from("uploads").upload(path, item.file, {
        contentType: item.file.type,
        upsert: false,
      });
      if (error) throw new Error(error.message || "Upload failed");
      paths.push(path);
    }
    return paths;
  };

  useEffect(() => {
    if (!pendingPay) return;
    let cancelled = false;
    (async () => {
      try {
        const { clientId } = await paypalClientIdFn();
        if (!clientId || cancelled) {
          toast.error("PayPal is not configured. Request saved as payment pending.");
          return;
        }
        if (!window.paypal) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement("script");
            s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD`;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error("PayPal SDK failed to load"));
            document.body.appendChild(s);
          });
        }
        if (cancelled || !paypalRef.current || !window.paypal) return;
        paypalRef.current.innerHTML = "";
        window.paypal
          .Buttons({
            createOrder: async () => {
              const res = await createOrderFn({ data: { ticketId: pendingPay.ticketId } });
              return res.orderId;
            },
            onApprove: async (data: { orderID: string }) => {
              setBusy(true);
              try {
                const res = await captureFn({
                  data: { ticketId: pendingPay.ticketId, orderId: data.orderID },
                });
                setDoneCode(res.code);
                setPendingPay(null);
                toast.success("Payment verified. Your job is in the paid queue.");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Payment verification failed");
              } finally {
                setBusy(false);
              }
            },
            onError: () => toast.error("PayPal error. Request saved; try payment again later."),
          })
          .render(paypalRef.current);
        setPaypalReady(true);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not start PayPal");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingPay, createOrderFn, captureFn, paypalClientIdFn]);

  const submit = async () => {
    if (!canNext() || photos.length < 1) {
      toast.error("Please complete all required fields.");
      return;
    }
    setBusy(true);
    try {
      const photoPaths = await uploadAll(photos, "photos");
      const referencePaths = refs.length ? await uploadAll(refs, "refs") : [];
      const res = await submitFn({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          country: country.trim() || null,
          categories: categories as any,
          description: description.trim(),
          photoPaths,
          referencePaths,
          serviceType,
          photoCount: photos.length,
          quotedTotalUsd: quote,
        },
      });
      if (res.requiresPayment) {
        setPendingPay({ ticketId: res.id, code: res.code, amountUSD: res.quotedTotalUsd });
        toast.message(`Request ${res.code} saved. Complete PayPal to prioritise.`);
      } else {
        setDoneCode(res.code);
        toast.success(`Request ${res.code} submitted to the free standard queue.`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Submission failed");
    } finally {
      setBusy(false);
    }
  };

  if (doneCode) {
    return (
      <div className="min-h-[100dvh] bg-background text-foreground">
        <Header />
        <main className="mx-auto max-w-lg px-4 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FF6A1A]/15 text-[#FF6A1A]">
            <Check className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold">Request received</h1>
          <p className="mt-2 text-sm text-foreground/60">
            Ticket <span className="font-mono font-semibold text-[#FF6A1A]">{doneCode}</span>
          </p>
          <p className="mt-4 text-sm text-foreground/70">
            {serviceType === "standard_free"
              ? "Free standard queue. We will email when an editor can take the job."
              : "Payment verified. Our team will review according to capacity."}
          </p>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild className="bg-[#FF6A1A] hover:bg-[#FF7A2E]">
              <Link to="/studio">Back to AI Studio</Link>
            </Button>
            <Button variant="outline" onClick={() => { setDoneCode(null); setPendingPay(null); setStep(0); }}>
              Submit another
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (pendingPay) {
    return (
      <div className="min-h-[100dvh] bg-background text-foreground">
        <Header />
        <main className="mx-auto max-w-md px-4 py-10">
          <h1 className="text-xl font-semibold">Complete payment</h1>
          <p className="mt-2 text-sm text-foreground/60">
            Ticket <span className="font-mono text-[#FF6A1A]">{pendingPay.code}</span>
          </p>
          <p className="mt-3 text-sm">
            Amount due: <strong className="text-[#FF6A1A]">${pendingPay.amountUSD.toFixed(2)} USD</strong>
          </p>
          <p className="mt-2 text-xs text-foreground/50">
            Editing starts only after server-side payment verification.
          </p>
          <div ref={paypalRef} className="mt-6 min-h-[48px]" />
          {!paypalReady && (
            <p className="mt-2 flex items-center gap-2 text-xs text-foreground/50">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading PayPal…
            </p>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6">
        <section className="mb-8 rounded-3xl border border-white/10 bg-gradient-to-br from-[#FF6A1A]/15 via-background to-background p-6 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF6A1A]">
            Professional service · Not AI generation
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Instant Photoshopper</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/65">
            Real human editors restore, retouch, and refine your photographs. Free standard queue or paid priority — payment is verified before paid work begins.
          </p>
          <ul className="mt-4 grid gap-2 text-xs text-foreground/70 sm:grid-cols-3">
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Shield className="h-3.5 w-3.5 text-[#FF6A1A]" /> Private uploads
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Timer className="h-3.5 w-3.5 text-[#FF6A1A]" /> Free or priority
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 text-[#FF6A1A]" /> Priority from $4.99 / photo
            </li>
          </ul>
        </section>

        <div className="mb-6 flex flex-wrap gap-1.5">
          {STEPS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => i <= step && setStep(i)}
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-medium transition",
                i === step ? "bg-[#FF6A1A] text-white" : i < step ? "bg-[#FF6A1A]/20 text-[#FF6A1A]" : "bg-white/5 text-foreground/40",
              )}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Upload photographs</h2>
              <p className="text-sm text-foreground/55">Max 20 images, 25 MB each. Price uses photo count.</p>
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files, "photo"); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#FF6A1A]/40 bg-[#FF6A1A]/5 px-4 py-10 text-sm text-[#FF6A1A]">
                <ImagePlus className="h-8 w-8" />
                Choose photos · {photos.length} selected
              </button>
              {photos.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {photos.map((p) => (
                    <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl border border-white/10">
                      <img src={p.preview} alt="" className="h-full w-full object-cover" />
                      <button type="button" onClick={() => removePhoto(p.id, "photo")} className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white" aria-label="Remove">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">What should we edit?</h2>
              <p className="text-sm text-foreground/55">Pick one or more. No Photoshop experience needed.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {CATEGORIES.map((c) => {
                  const on = categories.includes(c.id);
                  return (
                    <button key={c.id} type="button" onClick={() => toggleCategory(c.id)} className={cn("rounded-xl border px-3 py-3 text-left text-sm", on ? "border-[#FF6A1A] bg-[#FF6A1A]/15" : "border-white/10 bg-black/20 text-foreground/70")}>
                      <span className="font-medium">{c.label}</span>
                      <span className="mt-1 block text-[11px] leading-snug text-foreground/45">{c.help}</span>
                    </button>
                  );
                })}
              </div>
              <input ref={refFileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files, "ref"); e.target.value = ""; }} />
              <Button type="button" variant="outline" size="sm" onClick={() => refFileRef.current?.click()}>
                Add reference images ({refs.length})
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Your details & description</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">Full name *</Label>
                  <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1" maxLength={120} />
                </div>
                <div>
                  <Label htmlFor="email">Email *</Label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" maxLength={200} />
                </div>
                <div>
                  <Label htmlFor="phone">Phone (optional)</Label>
                  <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" maxLength={40} />
                </div>
                <div>
                  <Label htmlFor="country">Country (optional)</Label>
                  <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1" maxLength={80} />
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs text-foreground/50">Need help wording it? Tap an example:</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_PROMPTS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setDescription(ex)}
                      className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-left text-[11px] text-foreground/70 hover:border-[#FF6A1A]/40"
                    >
                      {ex.slice(0, 48)}…
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="desc">Describe what you want in everyday language *</Label>
                <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 min-h-[140px]" maxLength={2000} placeholder="Describe what you want changed. Everyday language is fine." />
                <p className={cn("mt-1 text-xs", description.trim().length < 20 ? "text-amber-400" : "text-foreground/40")}>
                  {description.trim().length} / 2000 (minimum 20)
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Turnaround & pricing</h2>
              <p className="text-sm text-foreground/55">Priority from <strong>$4.99/photo</strong>; Express from <strong>$6.98/photo</strong>.</p>
              {([
                { id: "standard_free" as const, title: "Standard — Free", body: "Slower queue. No payment. No under-30-minute target." },
                { id: "priority" as const, title: "Priority — Paid", body: `About $${(Math.max(photos.length, 1) * 3.99 * 1.25).toFixed(2)} total (~$4.99/photo) for ${Math.max(photos.length, 1)} photo(s). Work starts after verified payment.` },
                { id: "express" as const, title: "Express — Paid rush target", body: `About $${(Math.max(photos.length, 1) * 3.99 * 1.75).toFixed(2)} total (~$6.98/photo). Under-30-minute delivery is a target after payment — not a guarantee.` },
              ] as const).map((opt) => (
                <button key={opt.id} type="button" onClick={() => setServiceType(opt.id)} className={cn("w-full rounded-2xl border p-4 text-left", serviceType === opt.id ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : "border-white/10 bg-black/20")}>
                  <p className="font-semibold">{opt.title}</p>
                  <p className="mt-1 text-xs text-foreground/60">{opt.body}</p>
                </button>
              ))}
              <div className="rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm">
                <div className="flex justify-between"><span className="text-foreground/60">Photos</span><span>{photos.length}</span></div>
                <div className="mt-1 flex justify-between font-semibold">
                  <span>Estimated total</span>
                  <span className="text-[#FF6A1A]">{quote === 0 ? "Free" : `$${quote.toFixed(2)} USD`}</span>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Review & submit</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between border-b border-white/5 py-2"><dt className="text-foreground/50">Photos</dt><dd>{photos.length}</dd></div>
                <div className="flex justify-between border-b border-white/5 py-2"><dt className="text-foreground/50">Contact</dt><dd className="text-right">{fullName}<br />{email}</dd></div>
                <div className="flex justify-between border-b border-white/5 py-2"><dt className="text-foreground/50">Service</dt><dd>{serviceType}</dd></div>
                <div className="flex justify-between py-2 font-semibold"><dt>Total</dt><dd className="text-[#FF6A1A]">{quote === 0 ? "Free standard queue" : `$${quote.toFixed(2)} USD`}</dd></div>
              </dl>
              <p className="text-xs text-foreground/50">
                {serviceType === "standard_free" ? "Submitting places your job in the free queue." : "You will pay with PayPal next. Editing starts only after server-side verification."}
              </p>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" disabled={step === 0 || busy} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</Button>
            {step < STEPS.length - 1 ? (
              <Button type="button" className="bg-[#FF6A1A] hover:bg-[#FF7A2E]" disabled={!canNext()} onClick={() => setStep((s) => s + 1)}>
                Continue <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" className="bg-[#FF6A1A] hover:bg-[#FF7A2E]" disabled={busy || !canNext()} onClick={() => void submit()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? " Submitting…" : serviceType === "standard_free" ? "Submit free request" : "Continue to payment"}
              </Button>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-foreground/40">
          Prefer AI tools? <Link to="/studio" className="text-[#FF6A1A] underline">Open AI Studio</Link>
        </p>
      </main>
    </div>
  );
}
