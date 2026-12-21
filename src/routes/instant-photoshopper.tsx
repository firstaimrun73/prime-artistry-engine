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
import {
  pageHead,
  SITE_NAME,
  instantPhotoshopperServiceJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  INSTANT_PHOTOSHOPPER_FAQS,
} from "@/lib/seo";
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
  head: () => {
    const title = `Instant Photoshopper | Professional Online Photo Editing — ${SITE_NAME}`;
    const description =
      "Professional human photo editing online. Restore old photos, remove objects, change backgrounds, and retouch portraits. Free standard queue or paid priority — not AI generation.";
    const base = pageHead({ title, description, path: "/instant-photoshopper" });
    const schemas = [
      instantPhotoshopperServiceJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Instant Photoshopper", path: "/instant-photoshopper" },
      ]),
      faqPageJsonLd(INSTANT_PHOTOSHOPPER_FAQS),
    ];
    return {
      ...base,
      scripts: schemas.map((data) => ({
        type: "application/ld+json",
        children: JSON.stringify(data),
      })),
    };
  },
  component: InstantPhotoshopperPage,
});

const CATEGORIES: { id: string; label: string; help: string }[] = [
  { id: "restore_old", label: "Restore my old photo", help: "Fix fading, scratches, tears or age damage." },
  { id: "remove_objects", label: "Remove unwanted objects", help: "People, logos, clutter, or other distractions." },
  { id: "background", label: "Change or clean background", help: "Solid color, blur, replace, or tidy the scene." },
  { id: "retouch_portrait", label: "Portrait retouch", help: "Natural skin, light, and facial polish." },
  { id: "product", label: "Product photo cleanup", help: "Shop-ready product shots." },
  { id: "custom", label: "Something else", help: "Any other edit — explain it in the description." },
];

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
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<{ id: string; file: File; preview: string }[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [serviceType, setServiceType] = useState<ServiceType>("standard_free");
  const [busy, setBusy] = useState(false);
  const [doneCode, setDoneCode] = useState<string | null>(null);
  const [pendingPay, setPendingPay] = useState<{
    ticketId: string;
    ticketCode: string;
    amountUsd: number;
  } | null>(null);
  const [paypalReady, setPaypalReady] = useState(false);

  useEffect(() => {
    return () => {
      photos.forEach((p) => {
        try {
          URL.revokeObjectURL(p.preview);
        } catch {
          /* ignore */
        }
      });
    };
  }, [photos]);

  const onFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const next: { id: string; file: File; preview: string }[] = [];
    for (const file of Array.from(list)) {
      if (!file.type.startsWith("image/")) {
        toast.error("Images only");
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        toast.error("Max 25 MB per image");
        continue;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }
    setPhotos((prev) => [...prev, ...next].slice(0, 12));
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const hit = prev.find((p) => p.id === id);
      if (hit) {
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
    setCategories((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const canNext = useMemo(() => {
    if (step === 0) return photos.length > 0;
    if (step === 1) return categories.length > 0;
    if (step === 2) {
      const d = description.trim().length >= 20;
      if (user) return d;
      return d && guestName.trim().length >= 2 && /.+@.+\..+/.test(guestEmail.trim());
    }
    if (step === 3) return !!serviceType;
    return true;
  }, [step, photos.length, categories.length, description, user, guestName, guestEmail, serviceType]);

  useEffect(() => {
    if (!pendingPay) return;
    let cancelled = false;
    (async () => {
      try {
        const clientId = await getPaypalClientId();
        if (!clientId || cancelled) return;
        if (!document.getElementById("paypal-sdk")) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement("script");
            s.id = "paypal-sdk";
            s.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=USD`;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error("PayPal SDK failed"));
            document.body.appendChild(s);
          });
        }
        if (cancelled) return;
        setPaypalReady(true);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "PayPal unavailable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingPay]);

  useEffect(() => {
    if (!pendingPay || !paypalReady || !window.paypal) return;
    const el = document.getElementById("paypal-buttons-ips");
    if (!el) return;
    el.innerHTML = "";
    try {
      window.paypal
        .Buttons({
          createOrder: async () => {
            const res = await createOrderFn({
              data: { ticketId: pendingPay.ticketId, expectedUsd: pendingPay.amountUsd },
            });
            const id = (res as { orderId?: string })?.orderId;
            if (!id) throw new Error("Could not create PayPal order");
            return id;
          },
          onApprove: async (data: { orderID: string }) => {
            setBusy(true);
            try {
              await captureFn({ data: { orderId: data.orderID, ticketId: pendingPay.ticketId } });
              setDoneCode(pendingPay.ticketCode);
              setPendingPay(null);
              toast.success("Payment verified");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Payment failed");
            } finally {
              setBusy(false);
            }
          },
          onError: () => toast.error("PayPal error"),
        })
        .render("#paypal-buttons-ips");
    } catch {
      toast.error("Could not load PayPal buttons");
    }
  }, [pendingPay, paypalReady, createOrderFn, captureFn]);

  const submit = async () => {
    if (!canNext) return;
    setBusy(true);
    try {
      const res = await submitFn({
        data: {
          guestName: user ? undefined : guestName.trim(),
          guestEmail: user ? undefined : guestEmail.trim(),
          categories,
          description: description.trim(),
          serviceType,
          photoCount: photos.length,
        },
      });
      const ticketId = (res as { ticketId?: string })?.ticketId;
      const ticketCode = (res as { ticketCode?: string })?.ticketCode || ticketId || "submitted";
      if (serviceType === "standard_free") {
        setDoneCode(ticketCode);
        toast.success("Request submitted");
      } else {
        const q = await quotePhotoshopperUsd({ data: { photoCount: photos.length, serviceType } });
        const amountUsd = Number((q as { totalUsd?: number })?.totalUsd || 0);
        if (!ticketId || amountUsd <= 0) throw new Error("Could not prepare payment");
        setPendingPay({ ticketId, ticketCode, amountUsd });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  };

  if (doneCode) {
    return (
      <div className="min-h-[100dvh] bg-background text-foreground">
        <Header />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-2xl font-semibold">Request received</h1>
          <p className="mt-3 text-sm text-foreground/65">
            Reference <span className="font-mono text-[#FF6A1A]">{doneCode}</span>. Our team will review your
            Instant Photoshopper job.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <Button asChild className="rounded-full bg-[#FF6A1A] hover:bg-[#FF7A2E]">
              <Link to="/studio">Back to Studio</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setDoneCode(null);
                setPendingPay(null);
                setStep(0);
              }}
            >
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
        <main className="mx-auto max-w-lg px-4 py-12">
          <h1 className="text-xl font-semibold">Complete payment</h1>
          <p className="mt-2 text-sm text-foreground/65">
            Ticket {pendingPay.ticketCode}. Amount due:{" "}
            <strong className="text-[#FF6A1A]">${pendingPay.amountUsd.toFixed(2)} USD</strong>. Editing starts
            only after server-side PayPal verification.
          </p>
          <div id="paypal-buttons-ips" className="mt-6 min-h-[48px]" />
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
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Instant Photoshopper — professional photo editing online
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/65">
            Hire real human Photoshop professionals to restore old photos, remove unwanted objects,
            change backgrounds, and retouch portraits. Free standard queue available; paid priority
            starts only after verified payment. This is not AI image generation.
          </p>
          <ul className="mt-4 grid gap-2 text-xs text-foreground/70 sm:grid-cols-3">
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Shield className="h-3.5 w-3.5 text-[#FF6A1A]" /> Private uploads
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Timer className="h-3.5 w-3.5 text-[#FF6A1A]" /> Free or priority
            </li>
            <li className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 text-[#FF6A1A]" /> Human editors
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
                i === step
                  ? "bg-[#FF6A1A] text-white"
                  : i < step
                    ? "bg-[#FF6A1A]/20 text-[#FF6A1A]"
                    : "bg-white/5 text-foreground/40",
              )}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>

        {step === 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Upload photos</h2>
            <p className="text-sm text-foreground/60">Up to 12 images · JPEG, PNG, WebP · max 25 MB each.</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Button type="button" variant="outline" className="rounded-full" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="mr-2 h-4 w-4" /> Add photos
            </Button>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map((p) => (
                <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl border border-white/10">
                  <img src={p.preview} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"
                    onClick={() => removePhoto(p.id)}
                    aria-label="Remove"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">What do you need?</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => {
                const on = categories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory(c.id)}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition",
                      on ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : "border-white/10 bg-white/[0.03]",
                    )}
                  >
                    <p className="text-sm font-semibold">{c.label}</p>
                    <p className="mt-1 text-xs text-foreground/55">{c.help}</p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Your details & description</h2>
            {!user && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="gname">Name</Label>
                  <Input id="gname" value={guestName} onChange={(e) => setGuestName(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="gemail">Email</Label>
                  <Input
                    id="gemail"
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="desc">Describe the edit</Label>
              <Textarea
                id="desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 min-h-[140px]"
                maxLength={2000}
                placeholder="Describe what you want changed. Everyday language is fine."
              />
              <p className={cn("mt-1 text-xs", description.trim().length < 20 ? "text-amber-400" : "text-foreground/40")}>
                {description.trim().length} / 2000 (minimum 20)
              </p>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Turnaround</h2>
            <div className="grid gap-3">
              {(
                [
                  {
                    id: "standard_free" as const,
                    title: "Standard — Free",
                    body: "Slower queue. No payment. No under-30-minute target.",
                  },
                  {
                    id: "priority" as const,
                    title: "Priority — Paid",
                    body: `About $${(Math.max(photos.length, 1) * 3.99 * 1.25).toFixed(2)} total (~$4.99/photo). Work starts after verified payment.`,
                  },
                  {
                    id: "express" as const,
                    title: "Express — Paid rush target",
                    body: `About $${(Math.max(photos.length, 1) * 3.99 * 1.75).toFixed(2)} total (~$6.98/photo). Under-30-minute delivery is a target after payment — not a guarantee.`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setServiceType(opt.id)}
                  className={cn(
                    "rounded-2xl border p-4 text-left",
                    serviceType === opt.id ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : "border-white/10",
                  )}
                >
                  <p className="font-semibold">{opt.title}</p>
                  <p className="mt-1 text-xs text-foreground/60">{opt.body}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Review</h2>
            <p className="text-sm text-foreground/65">
              {photos.length} photo(s) · {categories.length} category selection(s) ·{" "}
              {serviceType === "standard_free"
                ? "Free standard queue"
                : serviceType === "priority"
                  ? "Priority paid"
                  : "Express paid"}
            </p>
            <p className="text-xs text-foreground/50">
              {serviceType === "standard_free"
                ? "Submitting places your job in the free queue."
                : "You will pay with PayPal next. Editing starts only after server-side verification."}
            </p>
          </section>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button type="button" variant="outline" disabled={step === 0 || busy} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            Back
          </Button>
          {step < 4 ? (
            <Button
              type="button"
              className="rounded-full bg-[#FF6A1A] hover:bg-[#FF7A2E]"
              disabled={!canNext || busy}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
            >
              Continue <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="rounded-full bg-[#FF6A1A] hover:bg-[#FF7A2E]"
              disabled={busy}
              onClick={() => void submit()}
            >
              {busy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : serviceType === "standard_free" ? (
                "Submit free request"
              ) : (
                "Continue to payment"
              )}
            </Button>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-foreground/40">
          Prefer AI tools?{" "}
          <Link to="/studio" className="text-[#FF6A1A] underline">
            Open AI Studio
          </Link>
        </p>

        <section className="mt-12 border-t border-white/10 pt-10" aria-labelledby="ips-faq-heading">
          <h2 id="ips-faq-heading" className="text-lg font-semibold tracking-tight">
            Instant Photoshopper FAQ
          </h2>
          <dl className="mt-4 space-y-4 text-sm text-foreground/70">
            {INSTANT_PHOTOSHOPPER_FAQS.map((item) => (
              <div key={item.q} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <dt className="font-semibold text-foreground/90">{item.q}</dt>
                <dd className="mt-1.5 leading-relaxed">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  );
}
