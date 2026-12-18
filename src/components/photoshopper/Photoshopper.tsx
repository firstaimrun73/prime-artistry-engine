/**
 * Instant Photoshopper — multi-step paid human edit request.
 * Flow: type → count → task+speed → brief → upload → contact? → quote → done
 * Prices only appear on the quote step. Server recomputes price.
 */
import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Loader2, Lock, Upload, CheckCircle2 } from "lucide-react";
import {
  computePsPrice,
  PS_TASK_LABELS,
  type PsKind,
  type PsTask,
  type PsTurnaround,
} from "@/lib/photoshopper/pricing";

type Step =
  | "type"
  | "count"
  | "task"
  | "brief"
  | "upload"
  | "contact"
  | "quote"
  | "done";

type FileMeta = { name: string; size: number; mime: string; key?: string };

const PHOTO_TASKS: PsTask[] = ["retouch", "remove", "composite", "restore", "edit", "adv"];
const VIDEO_TASKS: PsTask[] = ["trim", "edit", "adv"];

export function Photoshopper() {
  const { user, profile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const loggedIn = !!user;

  const [step, setStep] = useState<Step>("type");
  const [kind, setKind] = useState<PsKind>("photo");
  const [itemCount, setItemCount] = useState(1);
  const [videoMinutes, setVideoMinutes] = useState(1);
  const [res4k, setRes4k] = useState(false);
  const [task, setTask] = useState<PsTask>("retouch");
  const [turnaround, setTurnaround] = useState<PsTurnaround>("std");
  const [notes, setNotes] = useState("");
  const [keep, setKeep] = useState("");
  const [style, setStyle] = useState("");
  const [format, setFormat] = useState("");
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [customQuote, setCustomQuote] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const quote = useMemo(
    () =>
      computePsPrice({
        kind,
        task,
        itemCount,
        videoMinutes,
        res4k,
        turnaround,
      }),
    [kind, task, itemCount, videoMinutes, res4k, turnaround],
  );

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
    "bg-rose-700 hover:bg-rose-800",
  );
  const ghostBtn = cn(
    "rounded-xl border px-4 py-3 text-sm font-medium",
    isDark ? "border-white/15 text-white/80" : "border-border text-foreground",
  );

  const nextAfterType = () => setStep("count");
  const nextAfterCount = () => {
    setTask(kind === "photo" ? "retouch" : "trim");
    setStep("task");
  };
  const nextAfterTask = () => setStep("brief");
  const nextAfterBrief = () => setStep("upload");
  const nextAfterUpload = () => {
    if (loggedIn) setStep("quote");
    else setStep("contact");
  };
  const nextAfterContact = () => {
    if (!contactName.trim() || (!contactEmail.trim() && !contactPhone.trim())) {
      toast.error("Name and email or phone are required.");
      return;
    }
    setStep("quote");
  };

  const onPickFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const next: FileMeta[] = [];
    for (const f of Array.from(list)) {
      if (f.size > 500 * 1024 * 1024) {
        toast.error(`${f.name} is over 500 MB`);
        continue;
      }
      if (!/^(image|video)\//.test(f.type) && !/\.(psd|zip)$/i.test(f.name)) {
        toast.error(`${f.name}: use image, video, PSD or ZIP`);
        continue;
      }
      next.push({ name: f.name, size: f.size, mime: f.type || "application/octet-stream" });
    }
    setFiles((prev) => [...prev, ...next].slice(0, 20));
  };

  const submitRequest = async () => {
    setBusy(true);
    try {
      const brief = { notes, keep, style, format };
      const headers: Record<string, string> = { "content-type": "application/json" };
      try {
        const { data } = await (await import("@/integrations/supabase/client")).supabase.auth.getSession();
        const access = data.session?.access_token;
        if (access) headers.authorization = `Bearer ${access}`;
      } catch {
        /* guest */
      }
      const res = await fetch("/api/ps/create-request", {
        method: "POST",
        headers,
        body: JSON.stringify({
          kind,
          task,
          itemCount,
          videoMinutes: kind === "video" ? videoMinutes : undefined,
          res4k: kind === "video" ? res4k : false,
          turnaround,
          brief,
          files,
          contactName: loggedIn
            ? profile?.display_name || profile?.email || ""
            : contactName,
          contactEmail: loggedIn ? profile?.email || "" : contactEmail,
          contactPhone: loggedIn ? "" : contactPhone,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not create request");
      setToken(data.ref || data.token);
      setCustomQuote(!!data.custom);
      setCheckoutUrl(data.checkout_url || null);
      setStep("done");
      toast.success("Request created");
    } catch (e: any) {
      toast.error(e?.message || "Request failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6 pb-16">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
          Paid human edit
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Instant Photoshopper</h1>
        <p className={cn("mt-2 text-sm", isDark ? "text-white/55" : "text-muted-foreground")}>
          End-to-end private. Only our editors see your files. Every request gets a token number.
          Files are deleted after delivery.
        </p>
      </div>

      {step === "type" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">What are you sending?</h2>
          <div className="grid grid-cols-2 gap-2">
            {(["photo", "video"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={cn(
                  "rounded-2xl border px-4 py-6 text-left font-semibold capitalize transition",
                  kind === k
                    ? "border-rose-600 bg-rose-600/10 text-rose-700 dark:text-rose-300"
                    : isDark
                      ? "border-white/10"
                      : "border-border",
                )}
                onClick={() => setKind(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <button type="button" className={primaryBtn + " w-full"} onClick={nextAfterType}>
            Continue
          </button>
        </div>
      )}

      {step === "count" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">How many {kind === "photo" ? "images" : "clips"}?</h2>
          <input
            className={field}
            type="number"
            min={1}
            max={50}
            value={itemCount}
            onChange={(e) => setItemCount(Math.max(1, Number(e.target.value) || 1))}
          />
          {kind === "video" && (
            <>
              <label className="block text-sm">
                Total minutes (approx)
                <input
                  className={field + " mt-1"}
                  type="number"
                  min={1}
                  max={120}
                  value={videoMinutes}
                  onChange={(e) => setVideoMinutes(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={res4k} onChange={(e) => setRes4k(e.target.checked)} />
                4K delivery
              </label>
            </>
          )}
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("type")}>
              Back
            </button>
            <button type="button" className={primaryBtn + " flex-1"} onClick={nextAfterCount}>
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "task" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Edit type</h2>
          <div className="grid gap-2">
            {(kind === "photo" ? PHOTO_TASKS : VIDEO_TASKS).map((t) => (
              <button
                key={t}
                type="button"
                className={cn(
                  "rounded-xl border px-3 py-3 text-left text-sm font-medium",
                  task === t
                    ? "border-rose-600 bg-rose-600/10"
                    : isDark
                      ? "border-white/10"
                      : "border-border",
                )}
                onClick={() => setTask(t)}
              >
                {PS_TASK_LABELS[t]}
              </button>
            ))}
          </div>
          <h2 className="pt-2 font-semibold">Turnaround</h2>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["std", "Standard"],
                ["rush", "Rush"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={cn(
                  "rounded-xl border px-3 py-3 text-sm font-medium",
                  turnaround === id
                    ? "border-rose-600 bg-rose-600/10"
                    : isDark
                      ? "border-white/10"
                      : "border-border",
                )}
                onClick={() => setTurnaround(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("count")}>
              Back
            </button>
            <button type="button" className={primaryBtn + " flex-1"} onClick={nextAfterTask}>
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "brief" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Detailed brief</h2>
          <textarea
            className={field}
            rows={4}
            placeholder="What should we change?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <input
            className={field}
            placeholder="What to keep the same (optional)"
            value={keep}
            onChange={(e) => setKeep(e.target.value)}
          />
          <input
            className={field}
            placeholder="Style reference (optional)"
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          />
          <input
            className={field}
            placeholder="Output format (optional)"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("task")}>
              Back
            </button>
            <button
              type="button"
              className={primaryBtn + " flex-1"}
              disabled={!notes.trim()}
              onClick={nextAfterBrief}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "upload" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Upload files</h2>
          <p className={cn("text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
            Images or video · max 500 MB each · private storage
          </p>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*,video/*,.psd,.zip"
            className="hidden"
            onChange={(e) => {
              onPickFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className={ghostBtn + " flex w-full items-center justify-center gap-2"}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" /> Add files
          </button>
          {files.length > 0 && (
            <ul className="space-y-1 text-sm">
              {files.map((f, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    className="text-rose-600"
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("brief")}>
              Back
            </button>
            <button
              type="button"
              className={primaryBtn + " flex-1"}
              disabled={files.length === 0}
              onClick={nextAfterUpload}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "contact" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Contact</h2>
          <input
            className={field}
            placeholder="Your name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
          <input
            className={field}
            type="email"
            placeholder="Email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
          <input
            className={field}
            placeholder="Phone (if no email)"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={() => setStep("upload")}>
              Back
            </button>
            <button type="button" className={primaryBtn + " flex-1"} onClick={nextAfterContact}>
              Continue
            </button>
          </div>
        </div>
      )}

      {step === "quote" && (
        <div className={card + " space-y-3"}>
          <h2 className="font-semibold">Your quote</h2>
          <div className={cn("rounded-2xl p-4 text-sm", isDark ? "bg-black/30" : "bg-muted/40")}>
            <p>
              {kind} · {PS_TASK_LABELS[task]} · {itemCount} item{itemCount > 1 ? "s" : ""} ·{" "}
              {turnaround === "rush" ? "Rush" : "Standard"}
            </p>
            {quote.custom ? (
              <p className="mt-3 text-2xl font-bold">$100+</p>
            ) : (
              <p className="mt-3 text-2xl font-bold">${quote.priceUsd.toFixed(2)}</p>
            )}
          </div>
          <p className={cn("flex items-start gap-2 text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            End-to-end private. Only our editors see your files. Every request gets a token number.
            Files are deleted after delivery.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className={ghostBtn}
              onClick={() => setStep(loggedIn ? "upload" : "contact")}
            >
              Back
            </button>
            {quote.custom ? (
              <a
                className={primaryBtn + " flex-1 text-center"}
                href={`mailto:admin@motio2edit.com?subject=Custom%20Photoshopper%20quote&body=${encodeURIComponent(notes)}`}
              >
                Request custom quote
              </a>
            ) : (
              <button
                type="button"
                className={primaryBtn + " flex-1"}
                disabled={busy}
                onClick={() => void submitRequest()}
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Pay ${quote.priceUsd.toFixed(2)} with PayPal
              </button>
            )}
          </div>
        </div>
      )}

      {step === "done" && (
        <div className={card + " space-y-3 text-center"}>
          <CheckCircle2 className="mx-auto h-10 w-10 text-rose-600" />
          <h2 className="text-xl font-bold">Request submitted</h2>
          {token && (
            <p className="font-mono text-sm">
              Token <b>{token}</b>
            </p>
          )}
          <p className={cn("text-sm", isDark ? "text-white/60" : "text-muted-foreground")}>
            Your request will be mailed to our editor team once creation is done.
          </p>
          {checkoutUrl && (
            <a className={primaryBtn + " inline-flex"} href={checkoutUrl}>
              Complete PayPal payment
            </a>
          )}
          {customQuote && <p className="text-sm">We will email a custom quote for this job.</p>}
          <Link to="/studio" className="block text-sm underline">
            Back to Studio
          </Link>
        </div>
      )}
    </main>
  );
}

export function PhotoshopperAdmin() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-bold">Instant Photoshopper · Admin</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Paid requests appear in admin email (ADMIN_EMAIL) with token and file links. Mark delivery from
        your ops workflow.
      </p>
    </main>
  );
}
