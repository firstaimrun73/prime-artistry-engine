/**
 * Ukrainian Maluto restore landing — mobile-first, guest-first.
 * Open via /ua/vidnovyty (no hard geo block). Soft banner on homepage.
 */
import { Link, useSearch } from "@tanstack/react-router";
import {
  useCallback, useEffect, useRef, useState,
  type ChangeEvent, type DragEvent,
} from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/BrandMark";
import { UA_COPY } from "@/lib/ua-restore/ua-copy";
import {
  startUaRestoreCheckout,
  completeUaRestoreAfterPayment,
  getUaRestoreStatus,
} from "@/lib/ua-restore/ua-restore.functions";
import { cn } from "@/lib/utils";

const MAX_BYTES = 20 * 1024 * 1024;
export type UaRestoreMode = "keep_bw" | "add_colour";
type Phase = "idle" | "uploading" | "awaiting_return" | "processing" | "done" | "failed" | "cancelled";

function isAcceptableImage(file: File): boolean {
  const typeOk = /image\/(jpeg|jpg|png|webp)/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
  return typeOk && file.size > 0 && file.size <= MAX_BYTES;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || "");
      const i = s.indexOf(",");
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function UaRestoreLanding() {
  const search = useSearch({ from: "/ua/vidnovyty" }) as { token?: string; paid?: string; cancel?: string };
  const startCheckout = useServerFn(startUaRestoreCheckout);
  const completePayment = useServerFn(completeUaRestoreAfterPayment);
  const getStatus = useServerFn(getUaRestoreStatus);

  const [phase, setPhase] = useState<Phase>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<UaRestoreMode>("keep_bw");
  const [dragOver, setDragOver] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const runLock = useRef(false);
  const bootRef = useRef(false);

  useEffect(() => {
    const prev = document.documentElement.lang;
    document.documentElement.lang = "uk";
    return () => { document.documentElement.lang = prev || "en"; };
  }, []);

  useEffect(() => {
    return () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); };
  }, [preview]);

  async function runComplete(tok: string, retry: boolean) {
    if (runLock.current) return;
    runLock.current = true;
    setBusy(true);
    setPhase("processing");
    try {
      const res = await completePayment({ data: { token: tok, retry: retry || undefined } });
      if (res.ok && res.status === "done" && res.resultUrl) {
        setResultUrl(res.resultUrl);
        setPhase("done");
        setCanRetry(false);
        return;
      }
      if (res.ok && res.status === "processing") {
        for (let i = 0; i < 40; i++) {
          await new Promise((r) => setTimeout(r, 2500));
          const st = await getStatus({ data: { token: tok } });
          if (st.ok && st.found && st.status === "done" && st.resultPath) {
            setResultUrl(st.resultPath);
            setPhase("done");
            setCanRetry(false);
            return;
          }
          if (st.ok && st.found && st.status === "failed") {
            setCanRetry(!!st.canRetry);
            setPhase("failed");
            toast.error(st.canRetry ? UA_COPY.retry_note : UA_COPY.failed_final);
            return;
          }
        }
        setPhase("failed");
        toast.error(UA_COPY.error);
        return;
      }
      setCanRetry(!!(res as { canRetry?: boolean }).canRetry);
      setPhase("failed");
      const exhausted = !!(res as { exhausted?: boolean }).exhausted;
      toast.error(
        exhausted
          ? UA_COPY.failed_final
          : (res as { retryMessage?: string }).retryMessage || (res as { error?: string }).error || UA_COPY.error,
      );
    } catch {
      setPhase("failed");
      toast.error(UA_COPY.error);
    } finally {
      runLock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (bootRef.current) return;
    const t = search.token;
    if (!t) return;
    bootRef.current = true;
    if (search.cancel === "1") {
      setToken(t);
      setPhase("cancelled");
      toast.message(UA_COPY.no_charge);
      return;
    }
    if (search.paid === "1") {
      setToken(t);
      setPhase("processing");
      void runComplete(t, false);
    } else {
      setToken(t);
      void (async () => {
        try {
          const st = await getStatus({ data: { token: t } });
          if (st.ok && st.found) {
            if (st.status === "done" && st.resultPath) {
              setResultUrl(st.resultPath);
              setPhase("done");
            } else if (st.status === "failed") {
              setCanRetry(!!st.canRetry);
              setPhase("failed");
            } else if (st.status === "processing") {
              setPhase("processing");
              void runComplete(t, false);
            }
          }
        } catch { /* ignore */ }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.token, search.paid, search.cancel]);

  const clear = useCallback(() => {
    setFile(null);
    setPreview((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return null;
    });
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const onPick = useCallback((f: File | null) => {
    if (!f) return;
    if (!isAcceptableImage(f)) { toast.error(UA_COPY.error); return; }
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreview((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return url;
    });
  }, []);

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    onPick(e.target.files?.[0] ?? null);
    e.target.value = "";
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    onPick(e.dataTransfer.files?.[0] ?? null);
  };

  const onGenerate = async () => {
    if (!file || busy || runLock.current) {
      if (!file) toast.error(UA_COPY.error);
      return;
    }
    runLock.current = true;
    setBusy(true);
    setPhase("uploading");
    try {
      const b64 = await fileToBase64(file);
      const contentType = (file.type || "image/jpeg") as "image/jpeg" | "image/png" | "image/webp" | "image/jpg";
      const res = await startCheckout({
        data: {
          mode: mode === "add_colour" ? "colour" : "bw",
          fileBase64: b64,
          fileName: file.name.slice(0, 180),
          contentType: contentType === "image/jpg" ? "image/jpeg" : contentType,
          origin: window.location.origin,
        },
      });
      if (!res.ok || !res.approveUrl) {
        toast.error(res.error || UA_COPY.error);
        setPhase("idle");
        return;
      }
      setToken(res.token);
      try { sessionStorage.setItem("ua_restore_token", res.token); } catch { /* ignore */ }
      setPhase("awaiting_return");
      window.location.href = res.approveUrl;
    } catch {
      toast.error(UA_COPY.error);
      setPhase("idle");
    } finally {
      runLock.current = false;
      setBusy(false);
    }
  };

  const onRetry = () => {
    const t = token || search.token;
    if (!t) { toast.error(UA_COPY.error); return; }
    void runComplete(t, true);
  };

  const onDownload = () => {
    if (!resultUrl) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = "motio2edit-vidnovlene.jpg";
    a.rel = "noopener";
    a.target = "_blank";
    a.click();
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden bg-[#0E0C0A] text-[#F5F1EC]">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,106,26,0.14),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(108,92,231,0.10),_transparent_50%)]"
        aria-hidden
      />
      <header className="relative z-10 border-b border-white/10 bg-[#0E0C0A]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-3 sm:h-16 sm:px-4">
          <Link to="/" className="min-w-0 shrink" aria-label="Motio2edit">
            <BrandMark size="sm" className="text-[#F5F1EC]" />
          </Link>
          <nav className="flex items-center gap-1 text-[11px] font-medium sm:gap-2 sm:text-xs">
            <Link to="/" className="rounded-lg px-2 py-1.5 text-white/70 transition hover:bg-white/5 hover:text-white">
              {UA_COPY.nav_home}
            </Link>
            <Link to="/studio" className="rounded-lg px-2 py-1.5 text-white/70 transition hover:bg-white/5 hover:text-white">
              {UA_COPY.nav_studio}
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signin", redirect: "/ua/vidnovyty" }}
              className="ml-0.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-white/90 transition hover:border-[#FF6A1A]/50 hover:bg-[#FF6A1A]/15"
            >
              {UA_COPY.nav_signin}
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-col px-3 pb-10 pt-6 sm:px-4 sm:pt-8">
        <h1 className="text-center text-[1.35rem] font-extrabold leading-snug tracking-tight sm:text-2xl">
          {UA_COPY.headline}
        </h1>
        <p className="mx-auto mt-2 max-w-[22rem] text-center text-[13px] leading-relaxed text-white/65 sm:text-sm">
          {UA_COPY.subtext}
        </p>

        {(phase === "processing" || phase === "uploading") && (
          <div className="mt-10 flex flex-col items-center gap-3 py-8 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-[#FF6A1A]" />
            <p className="text-sm font-medium text-white/85">
              {phase === "uploading" ? UA_COPY.loading : UA_COPY.processing}
            </p>
          </div>
        )}

        {phase === "done" && resultUrl && (
          <div className="mt-6 space-y-4">
            <p className="text-center text-sm font-semibold text-emerald-400">{UA_COPY.success}</p>
            <div className="grid grid-cols-2 gap-2">
              {preview && (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/30">
                  <p className="px-2 py-1 text-center text-[10px] text-white/50">{UA_COPY.before}</p>
                  <img src={preview} alt="" className="aspect-square w-full object-contain" />
                </div>
              )}
              <div className="overflow-hidden rounded-2xl border border-[#FF6A1A]/40 bg-black/30">
                <p className="px-2 py-1 text-center text-[10px] text-white/50">{UA_COPY.after}</p>
                <img src={resultUrl} alt="" className="aspect-square w-full object-contain" />
              </div>
            </div>
            <button type="button" onClick={onDownload} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FF6A1A] text-sm font-bold text-white shadow-lg shadow-orange-500/25">
              <Download className="h-4 w-4" />
              {UA_COPY.download}
            </button>
            <p className="text-center text-[11px] text-white/40">{UA_COPY.retention}</p>
          </div>
        )}

        {phase === "failed" && (
          <div className="mt-8 space-y-4 text-center">
            <p className="text-sm text-white/80">{canRetry ? UA_COPY.retry_note : UA_COPY.failed_final}</p>
            {!canRetry && <p className="text-[12px] text-white/50">{UA_COPY.support_hint}</p>}
            {canRetry ? (
              <button type="button" disabled={busy} onClick={onRetry} className="mx-auto flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-[#FF6A1A] text-sm font-bold text-white disabled:opacity-50">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : UA_COPY.retry}
              </button>
            ) : (
              <Link to="/" className="inline-block text-sm text-[#FF6A1A] underline underline-offset-2">{UA_COPY.nav_home}</Link>
            )}
          </div>
        )}

        {phase === "cancelled" && (
          <div className="mt-10 space-y-3 text-center">
            <p className="text-sm text-white/80">{UA_COPY.no_charge}</p>
            <button type="button" onClick={() => setPhase("idle")} className="text-sm font-semibold text-[#FF6A1A] underline underline-offset-2">{UA_COPY.upload}</button>
          </div>
        )}

        {(phase === "idle" || phase === "awaiting_return") && (
          <>
            <div
              className={cn(
                "mt-6 flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 transition",
                dragOver ? "border-[#FF6A1A] bg-[#FF6A1A]/10" : "border-white/15 bg-white/[0.03] hover:border-white/30",
              )}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") inputRef.current?.click(); }}
            >
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={onInput} />
              {preview ? (
                <div className="relative w-full max-w-[280px]">
                  <img src={preview} alt="" className="mx-auto max-h-[240px] w-full rounded-xl object-contain" />
                  <button type="button" className="absolute -right-2 -top-2 rounded-full bg-black/70 p-1.5 text-white/80 hover:text-white" onClick={(e) => { e.stopPropagation(); clear(); }} aria-label="Remove">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="mb-3 h-8 w-8 text-[#FF6A1A]/80" />
                  <p className="text-sm font-medium text-white/85">{UA_COPY.upload}</p>
                  <p className="mt-1 text-[11px] text-white/45">JPG, PNG, WEBP · max 20 MB</p>
                </>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMode("keep_bw")} className={cn("rounded-xl border px-3 py-3 text-left text-[13px] font-semibold transition", mode === "keep_bw" ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25")}>
                {UA_COPY.keep_bw}
              </button>
              <button type="button" onClick={() => setMode("add_colour")} className={cn("rounded-xl border px-3 py-3 text-left text-[13px] font-semibold transition", mode === "add_colour" ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25")}>
                {UA_COPY.add_colour}
              </button>
            </div>

            <button type="button" disabled={!file || busy} onClick={() => void onGenerate()} className="mt-5 flex h-12 w-full flex-col items-center justify-center rounded-full bg-[#FF6A1A] text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition enabled:hover:bg-[#FF7A2E] disabled:cursor-not-allowed disabled:opacity-40">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : (<><span>{UA_COPY.generate}</span><span className="text-[10px] font-medium opacity-80">{UA_COPY.price_uah}</span></>)}
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-white/50">{UA_COPY.pay_note}</p>
            <p className="mt-1.5 text-center text-[11px] text-white/40">{UA_COPY.retention}</p>
          </>
        )}
      </main>
    </div>
  );
}

export function UaRestoreLoadingState() {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" />
      <p className="text-sm font-medium text-white/80">{UA_COPY.loading}</p>
    </div>
  );
}
