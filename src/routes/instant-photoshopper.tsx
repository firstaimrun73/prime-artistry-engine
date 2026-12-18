/**
 * Instant Photoshopper — customer chat with Motion9 / professional Photoshoppers.
 */
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { toast } from "sonner";
import { Loader2, Paperclip, Send, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import {
  listMyPhotoshopperMessages,
  sendPhotoshopperCustomerMessage,
} from "@/lib/instant-photoshopper.functions";

export const Route = createFileRoute("/instant-photoshopper")({
  head: () =>
    pageHead({
      title: `Instant Photoshopper — ${SITE_NAME}`,
      description:
        "Connect with a professional photo and video editing expert. Tell us what you need, share your images, and receive personalized editing assistance.",
      path: "/instant-photoshopper",
    }),
  component: InstantPhotoshopperPage,
});

type ChatMsg = {
  id: string;
  role: "user" | "expert" | "system";
  text: string;
  at: number;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  pending?: boolean;
  kind?: string | null;
};

const WELCOME =
  "Hello! Welcome to Motio2edit Instant Photoshopper.\n\nI'm here to help you connect with a professional human editing expert.\n\nTell us what you'd like to edit and attach your photo or video. Our team will review your request, discuss the price with you, and begin once you approve.";

const PRICE_NOTICE =
  "This is a human-assisted editing service. The final price will be confirmed with you in chat before any work begins.";

function InstantPhotoshopperPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const sendFn = useServerFn(sendPhotoshopperCustomerMessage);
  const listFn = useServerFn(listMyPhotoshopperMessages);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    { id: "welcome", role: "system", text: WELCOME, at: Date.now() },
    { id: "price", role: "system", text: PRICE_NOTICE, at: Date.now() + 1 },
  ]);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const mapServerMsgs = useCallback((rows: any[]) => {
    return rows.map((r) => ({
      id: r.id,
      role: (r.sender_role === "customer" ? "user" : r.sender_role === "system" ? "system" : "expert") as ChatMsg["role"],
      text: r.body || "",
      at: new Date(r.created_at).getTime(),
      attachmentUrl: r.attachment_url,
      attachmentName: r.attachment_name,
      kind: r.kind,
    }));
  }, []);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const res = await listFn({ data: {} });
      if (res?.jobId) setJobId(res.jobId);
      if (res?.status) setJobStatus(res.status);
      if (res?.messages?.length) {
        setMsgs((prev) => {
          const system = prev.filter((m) => m.id === "welcome" || m.id === "price");
          return [...system, ...mapServerMsgs(res.messages)];
        });
      }
    } catch {
      /* offline / table missing */
    }
  }, [user, listFn, mapServerMsgs]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`ip-customer-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "photoshopper_messages" },
        (payload) => {
          const r = payload.new as any;
          if (!r || r.user_id !== user.id) return;
          setMsgs((m) => {
            if (m.some((x) => x.id === r.id)) return m;
            return [
              ...m,
              {
                id: r.id,
                role:
                  r.sender_role === "customer"
                    ? "user"
                    : r.sender_role === "system"
                      ? "system"
                      : "expert",
                text: r.body || "",
                at: new Date(r.created_at).getTime(),
                attachmentUrl: r.attachment_url,
                attachmentName: r.attachment_name,
                kind: r.kind,
              },
            ];
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const sync = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardInset(inset > 48 ? inset : 0);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, keyboardInset]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const line = 22;
    const maxH = line * 4;
    el.style.height = "auto";
    el.style.height = `${Math.min(maxH, Math.max(line * 1.2, el.scrollHeight))}px`;
  }, [input]);

  const send = async (text: string, file?: File | null) => {
    const body = text.trim();
    if (!body && !file) return;
    if (!user) {
      toast.message("Sign in to chat with Instant Photoshopper.");
      navigate({ to: "/auth", search: { mode: "signin", redirect: "/instant-photoshopper" } });
      return;
    }
    setBusy(true);
    const tempId = `u-${Date.now()}`;
    setMsgs((m) => [
      ...m,
      {
        id: tempId,
        role: "user",
        text: body || (file ? `Attached: ${file.name}` : ""),
        at: Date.now(),
        attachmentName: file?.name ?? null,
        pending: true,
      },
    ]);
    setInput("");
    try {
      let attachmentUrl: string | null = null;
      if (file) {
        const path = `instant-photoshopper/${user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("uploads").upload(path, file, { upsert: false });
        if (upErr) {
          toast.error(upErr.message || "Upload failed");
          setMsgs((m) => m.filter((x) => x.id !== tempId));
          setBusy(false);
          return;
        }
        const { data: pub } = supabase.storage.from("uploads").getPublicUrl(path);
        attachmentUrl = pub?.publicUrl || path;
      }
      const res = await sendFn({
        data: {
          message: body || `(Attachment: ${file?.name || "file"})`,
          attachmentUrl,
          attachmentName: file?.name ?? null,
        },
      });
      if (res?.jobId) setJobId(res.jobId);
      if (res?.status) setJobStatus(res.status);
      setMsgs((m) => m.filter((x) => x.id !== tempId));
      await loadHistory();
      toast.success("Message sent");
    } catch (e: any) {
      toast.error(e?.message || "Could not send");
      setMsgs((m) => m.filter((x) => x.id !== tempId));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div
      className={cn("flex min-h-[100dvh] flex-col", isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground")}
      style={{
        paddingBottom: keyboardInset > 0 ? keyboardInset : undefined,
        minHeight: keyboardInset > 0 ? "100svh" : undefined,
      }}
    >
      <Header />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-4 pb-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#FF6A1A]">Human-assisted editing</p>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              <span className="text-[#FF6A1A]">Instant</span>{" "}
              <span className={isDark ? "text-[#F5F1EC]" : "text-foreground"}>Photoshopper</span>
            </h1>
            <p className={cn("mt-1 text-sm", isDark ? "text-white/55" : "text-muted-foreground")}>
              Connect with a professional photo and video editing expert. Tell us what you need, share your images, and receive personalized editing assistance.
            </p>
            {jobStatus && <p className="mt-1 text-[11px] font-medium text-[#FF6A1A]">Status: {jobStatus}</p>}
          </div>
          <div className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium", isDark ? "border-white/10 bg-white/5" : "border-border bg-muted/50")}>
            <UserRound className="h-3.5 w-3.5 text-[#FF6A1A]" />
            Motion9
          </div>
        </div>

        {!user && (
          <div className={cn("mb-4 rounded-2xl border p-4 text-sm", isDark ? "border-white/10 bg-white/[0.04]" : "border-border bg-card")}>
            <p className="font-medium">Sign in to start your Photoshopper chat</p>
            <p className={cn("mt-1 text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
              Share your photo and the change you want — our team will connect you with a professional Photoshopper.
            </p>
            <Button className="mt-3 rounded-full bg-[#FF6A1A] hover:bg-[#E55F15]" onClick={() => navigate({ to: "/auth", search: { mode: "signin", redirect: "/instant-photoshopper" } })}>
              Sign in to continue
            </Button>
          </div>
        )}

        <div ref={listRef} className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto rounded-2xl border p-3", isDark ? "border-white/10 bg-black/20" : "border-border bg-muted/20")}>
          {msgs.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[90%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                m.role === "user"
                  ? "ml-auto bg-[#FF6A1A] text-white"
                  : m.role === "expert"
                    ? isDark
                      ? "bg-white/10 text-white/90"
                      : "border border-border bg-card"
                    : isDark
                      ? "bg-white/5 text-xs text-white/70"
                      : "bg-muted text-xs text-muted-foreground",
              )}
            >
              {m.role === "expert" && (
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">Motion9 Team</p>
              )}
              {m.text}
              {m.attachmentUrl && (
                <a href={m.attachmentUrl} target="_blank" rel="noreferrer" className="mt-1 block text-[11px] underline opacity-90">
                  {m.attachmentName || "Attachment"}
                </a>
              )}
              {m.pending && (
                <span className="mt-1 flex items-center gap-1 text-[10px] opacity-80">
                  <Loader2 className="h-3 w-3 animate-spin" /> Sending…
                </span>
              )}
              <p className="mt-1 text-[10px] opacity-50">{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          ))}
        </div>

        <div className={cn("sticky bottom-0 mt-3 flex items-end gap-2 rounded-2xl border p-2", isDark ? "border-white/10 bg-black/30" : "border-border bg-card")}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*,.pdf,.zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void send(input, f);
            }}
          />
          <button
            type="button"
            className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border", isDark ? "border-white/15 text-white/70" : "border-border text-muted-foreground")}
            aria-label="Attach media"
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={1}
            placeholder="Describe the edit you need…"
            className={cn("max-h-[5.5rem] min-h-[40px] flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-[1.375rem] outline-none", isDark ? "placeholder:text-white/35" : "placeholder:text-muted-foreground")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!busy) void send(input);
              }
            }}
          />
          <button type="button" disabled={busy} onClick={() => void send(input)} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#FF6A1A] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </div>

        <p className={cn("mt-2 text-center text-[11px]", isDark ? "text-white/40" : "text-muted-foreground")}>
          Personal Photoshopper · Price confirmed with you in chat ·{" "}
          <Link to="/studio" className="underline">
            Back to AI Studio
          </Link>
        </p>
      </main>
    </div>
  );
}
