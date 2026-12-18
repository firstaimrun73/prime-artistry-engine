/** Instant Prompt — packages, goal, contact (guests), pay, done. */
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Lock, Sparkles } from "lucide-react";

type Package = {
  id: string;
  slug: string;
  label: string;
  price_usd: number;
  prompt_count: number;
  popular?: boolean;
};

type Step = "package" | "goal" | "contact" | "pay" | "done";

const FALLBACK: Package[] = [
  { id: "starter", slug: "starter", label: "Starter", price_usd: 20, prompt_count: 1 },
  { id: "pro", slug: "pro", label: "Pro", price_usd: 59, prompt_count: 10, popular: true },
  { id: "master", slug: "master", label: "Master", price_usd: 149, prompt_count: 35 },
];

const TARGETS = ["ChatGPT", "Claude", "Grok", "Gemini", "Other"] as const;

export function InstantPrompt() {
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const loggedIn = !!user;

  const [packages, setPackages] = useState<Package[]>(FALLBACK);
  const [step, setStep] = useState<Step>("package");
  const [pkg, setPkg] = useState<Package | null>(FALLBACK[1]);
  const [goal, setGoal] = useState("");
  const [targetAi, setTargetAi] = useState("ChatGPT");
  const [exampleWrong, setExampleWrong] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/ip/packages");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.packages) && data.packages.length) {
          setPackages(data.packages);
          const pro = data.packages.find((p: Package) => p.slug === "pro" || p.popular);
          setPkg(pro || data.packages[0]);
        }
      } catch {
        /* fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const card = cn(
    "rounded-3xl border p-4 shadow-sm",
    isDark ? "border-white/10 bg-white/[0.04]" : "border-border bg-card",
  );
  const field = cn(
    "w-full rounded-xl border px-3 py-2.5 text-sm outline-none",
    isDark
      ? "border-white/15 bg-black/30 text-white placeholder:text-white/35"
      : "border-border bg-background text-foreground",
  );
  const primaryBtn = cn(
    "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-40",
    "bg-[#FF6A1A] hover:bg-[#E85E12]",
  );
  const ghostBtn = cn(
    "rounded-xl border px-4 py-3 text-sm font-medium",
    isDark ? "border-white/15 text-white/80" : "border-border text-foreground",
  );

  const submit = async () => {
    if (!pkg) return;
    setBusy(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      try {
        const { data } = await (await import("@/integrations/supabase/client")).supabase.auth.getSession();
        const access = data.session?.access_token;
        if (access) headers.authorization = `Bearer ${access}`;
      } catch {
        /* guest */
      }
      const res = await fetch("/api/ip/create-order", {
        method: "POST",
        headers,
        body: JSON.stringify({
          packageId: pkg.id,
          packageSlug: pkg.slug,
          goal,
          targetAi,
          brief: { exampleWrong },
          contactName: loggedIn ? profile?.display_name || profile?.email || "" : contactName,
          contactEmail: loggedIn ? profile?.email || "" : contactEmail,
          contactPhone: loggedIn ? "" : contactPhone,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not create order");
      setToken(data.ref || data.token);
      setCheckoutUrl(data.checkout_url || null);
      setStep("done");
      toast.success("Order created");
    } catch (e: any) {
      toast.error(e?.message || "Order failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6 pb-16">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#FF6A1A]">Custom prompts</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Instant Prompt</h1>
        <p className={cn("mt-2 text-sm", isDark ? "text-white/55" : "text-muted-foreground")}>
          Prompts that make AI understand you better and follow instructions more precisely. Private.
          Token tracked. Details deleted after delivery.
        </p>
      </div>

      {step === "package" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Pick a package</h2>
          <div className="grid gap-2">
            {packages.map((p) => (
              <button
                key={p.id}
                type="button"
                className={cn(
                  "rounded-2xl border px-4 py-4 text-left transition",
                  pkg?.id === p.id ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : isDark ? "border-white/10" : "border-border",
                )}
                onClick={() => setPkg(p)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {p.label}
                    {(p.popular || p.slug === "pro") && (
                      <span className="ml-2 rounded-full bg-[#FF6A1A]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF6A1A]">
                        Most popular
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-bold">${Number(p.price_usd).toFixed(0)}</span>
                </div>
                <p className={cn("mt-1 text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
                  {p.prompt_count} prompt{p.prompt_count > 1 ? "s" : ""}
                </p>
              </button>
            ))}
          </div>
          <button type="button" className={primaryBtn + " w-full"} onClick={() => setStep("goal")}>
            Continue
          </button>
        </div>
      )}

      {step === "goal" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">What do you want the AI to do?</h2>
          <textarea className={field} rows={4} placeholder="Your goal in plain language" value={goal} onChange={(e) => setGoal(e.target.value)} />
          <h2 className="font-semibold">Which AI will you use?</h2>
          <div className="flex flex-wrap gap-2">
            {TARGETS.map((t) => (
              <button
                key={t}
                type="button"
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium",
                  targetAi === t ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : isDark ? "border-white/10" : "border-border",
                )}
                onClick={() => setTargetAi(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <textarea
            className={field}
            rows={2}
            placeholder="Optional: paste an example of what went wrong before"
            value={exampleWrong}
            onChange={(e) => setExampleWrong(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("package")}>
              Back
            </button>
            <button
              type="button"
              className={primaryBtn + " flex-1"}
              onClick={() => {
                if (!goal.trim()) {
                  toast.error("Tell us what you want the AI to do.");
                  return;
                }
                setStep(loggedIn ? "pay" : "contact");
              }}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "contact" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Contact</h2>
          <input className={field} placeholder="Your name" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          <input className={field} type="email" placeholder="Email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          <input className={field} placeholder="Phone (if no email)" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("goal")}>
              Back
            </button>
            <button
              type="button"
              className={primaryBtn + " flex-1"}
              onClick={() => {
                if (!contactName.trim() || (!contactEmail.trim() && !contactPhone.trim())) {
                  toast.error("Name and email or phone are required.");
                  return;
                }
                setStep("pay");
              }}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "pay" && pkg && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Pay</h2>
          <div className={cn("rounded-2xl p-4 text-sm", isDark ? "bg-black/30" : "bg-muted/40")}>
            <p>
              {pkg.label} · {pkg.prompt_count} prompt{pkg.prompt_count > 1 ? "s" : ""}
            </p>
            <p className="mt-2 text-2xl font-bold">${Number(pkg.price_usd).toFixed(2)}</p>
          </div>
          <p className={cn("flex items-start gap-2 text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Private. Token tracked. Details deleted after delivery.
          </p>
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep(loggedIn ? "goal" : "contact")}>
              Back
            </button>
            <button type="button" className={primaryBtn + " flex-1"} disabled={busy} onClick={() => void submit()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Pay with PayPal
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className={card + " space-y-3 text-center"}>
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#FF6A1A]" />
          <h2 className="text-xl font-bold">Order submitted</h2>
          {token && <p className="font-mono text-lg font-bold tracking-wide">{token}</p>}
          <p className={cn("text-sm", isDark ? "text-white/60" : "text-muted-foreground")}>
            Delivery within 24 hours by email{loggedIn ? " and in your account" : ""}.
          </p>
          {checkoutUrl && (
            <a className={primaryBtn + " inline-flex"} href={checkoutUrl}>
              Complete PayPal payment
            </a>
          )}
          <Link to="/studio" className="block text-sm underline">
            Back to Studio
          </Link>
        </div>
      )}
    </main>
  );
}
