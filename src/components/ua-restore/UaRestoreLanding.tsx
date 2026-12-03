/**
 * Ukrainian Maluto restore landing — mobile-first, guest-first UI.
 * Step (a): full interactive UI (upload + mode). Payment/generation wired in later steps.
 * All customer text from UA_COPY only.
 */
import { Link } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/BrandMark";
import { UA_COPY } from "@/lib/ua-restore/ua-copy";
import { cn } from "@/lib/utils";

const MAX_BYTES = 20 * 1024 * 1024;

export type UaRestoreMode = "keep_bw" | "add_colour";

function isAcceptableImage(file: File): boolean {
  const typeOk =
    /image\/(jpeg|jpg|png|webp)/i.test(file.type) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);
  return typeOk && file.size > 0 && file.size <= MAX_BYTES;
}

export function UaRestoreLanding() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [mode, setMode] = useState<UaRestoreMode>("keep_bw");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.documentElement.lang;
    document.documentElement.lang = "uk";
    return () => {
      document.documentElement.lang = prev || "en";
    };
  }, []);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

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
    if (!isAcceptableImage(f)) {
      toast.error(UA_COPY.error);
      return;
    }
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

  /** Payment + generation wired in steps c/d. UI only in step a. */
  const onGenerate = () => {
    if (!file) {
      toast.error(UA_COPY.error);
      return;
    }
    toast.message(UA_COPY.pay_note);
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
            <Link
              to="/"
              className="rounded-lg px-2 py-1.5 text-white/70 transition hover:bg-white/5 hover:text-white"
            >
              {UA_COPY.nav_home}
            </Link>
            <Link
              to="/features"
              className="hidden rounded-lg px-2 py-1.5 text-white/70 transition hover:bg-white/5 hover:text-white xs:inline sm:inline"
            >
              {UA_COPY.nav_about}
            </Link>
            <Link
              to="/studio"
              className="rounded-lg px-2 py-1.5 text-white/70 transition hover:bg-white/5 hover:text-white"
            >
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

        <div
          className={cn(
            "mt-6 overflow-hidden rounded-3xl border border-white/12 bg-white/[0.04] shadow-2xl shadow-black/40 backdrop-blur-xl",
            dragOver && "border-[#FF6A1A]/60 ring-2 ring-[#FF6A1A]/25",
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {!preview ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-3 px-4 py-14 text-center transition hover:bg-white/[0.03]"
            >
              <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-[#FF6A1A]/15 text-[#FF6A1A]">
                <Upload className="h-6 w-6" />
              </span>
              <span className="text-sm font-semibold text-white">{UA_COPY.upload}</span>
              <span className="text-[11px] text-white/45">JPG · PNG · WEBP · 20 MB</span>
            </button>
          ) : (
            <div className="relative p-2 sm:p-3">
              <img
                src={preview}
                alt=""
                className="mx-auto max-h-[min(52vh,420px)] w-full rounded-2xl object-contain"
                draggable={false}
              />
              <button
                type="button"
                onClick={clear}
                className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur"
                aria-label="Clear"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="absolute bottom-3 left-3 rounded-full border border-white/20 bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur"
              >
                {UA_COPY.upload}
              </button>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            className="hidden"
            onChange={onInput}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("keep_bw")}
            className={cn(
              "rounded-2xl border px-3 py-3 text-left text-[12px] font-semibold leading-snug transition sm:text-[13px]",
              mode === "keep_bw"
                ? "border-[#FF6A1A]/70 bg-[#FF6A1A]/15 text-white"
                : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/25",
            )}
          >
            {UA_COPY.keep_bw}
          </button>
          <button
            type="button"
            onClick={() => setMode("add_colour")}
            className={cn(
              "rounded-2xl border px-3 py-3 text-left text-[12px] font-semibold leading-snug transition sm:text-[13px]",
              mode === "add_colour"
                ? "border-[#FF6A1A]/70 bg-[#FF6A1A]/15 text-white"
                : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/25",
            )}
          >
            {UA_COPY.add_colour}
          </button>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={!file}
          className={cn(
            "mt-5 flex h-12 w-full items-center justify-center rounded-full text-sm font-bold shadow-lg transition",
            file
              ? "bg-[#FF6A1A] text-white shadow-orange-500/25 hover:bg-[#FF7A2E]"
              : "cursor-not-allowed bg-white/10 text-white/40",
          )}
        >
          {UA_COPY.generate}
        </button>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-white/50">
          {UA_COPY.pay_note}
        </p>
        <p className="mt-1.5 text-center text-[11px] text-white/40">{UA_COPY.retention}</p>
      </main>
    </div>
  );
}

/** Loading state chrome for later steps (generation). */
export function UaRestoreLoadingState() {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-[#FF6A1A]" />
      <p className="text-sm font-medium text-white/80">{UA_COPY.loading}</p>
    </div>
  );
}
