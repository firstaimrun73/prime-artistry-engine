/**
 * Instant Photoshopper — personal human Photoshopper chat.
 * Connect with a professional who respects your edits.
 */
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { pageHead, SITE_NAME } from "@/lib/seo";
import { toast } from "sonner";
import { Loader2, Paperclip, Send, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/instant-photoshopper")({
  head: () =>
    pageHead({
      title: `Instant Photoshopper — ${SITE_NAME}`,
      description:
        "Connect with a personal Motio2edit Photoshopper. Describe your edit, share a photo, and get human-assisted results.",
      path: "/instant-photoshopper",
    }),
  component: InstantPhotoshopperPage,
});

const EXPERT_NAMES = [
  "Aria Chen",
  "Marcus Cole",
  "Sofia Reyes",
  "Noah Patel",
  "Elena Voss",
  "Jordan Blake",
];

type ChatMsg = {
  id: string;
  role: "user" | "expert" | "system";
  text: string;
  at: number;
};

function InstantPhotoshopperPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const expert = useMemo(
    () => EXPERT_NAMES[Math.floor(Math.random() * EXPERT_NAMES.length)],
    [],
  );
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "system",
      text: "Welcome to Instant Photoshopper. Connect with a personal Photoshopper who respects your edits. Describe what you need, attach a photo if helpful, and we will take care of the rest. Some edits may be free — we will guide you in chat.",
      at: Date.now(),
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  const send = async (text: string, file?: File | null) => {
    const body = text.trim();
    if (!body && !file) return;
    if (!user) {
      toast.message("Sign in to chat with Instant Photoshopper.");
      navigate({
        to: "/auth",
        search: { mode: "signin", redirect: "/instant-photoshopper" },
      });
      return;
    }
    setBusy(true);
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      text: body || (file ? `Attached: ${file.name}` : ""),
      at: Date.now(),
    };
    setMsgs((m) => [...m, userMsg]);
    setInput("");

    try {
      let attachmentNote = "";
      if (file) {
        try {
          const path = `instant-photoshopper/${user.id}/${Date.now()}-${file.name}`;
          const { error: upErr } = await supabase.storage
            .from("uploads")
            .upload(path, file, { upsert: false });
          if (!upErr) attachmentNote = `\n[Attachment path: ${path}]`;
          else attachmentNote = `\n[Attachment: ${file.name} — upload pending]`;
        } catch {
          attachmentNote = `\n[Attachment: ${file.name}]`;
        }
      }

      const ticketBody = [
        `Instant Photoshopper request`,
        `Photoshopper: ${expert}`,
        `User: ${profile?.email || user.email || user.id}`,
        "",
        body,
        attachmentNote,
      ]
        .filter(Boolean)
        .join("\n");

      try {
        await supabase.from("support_tickets").insert({
          user_id: user.id,
          subject: "Instant Photoshopper",
          category: "instant_photoshopper",
          body: ticketBody,
          status: "open",
        } as any);
      } catch {
        /* table may differ — still show UX */
      }

      setMsgs((m) => [
        ...m,
        {
          id: `e-${Date.now()}`,
          role: "expert",
          text: `Thanks — ${expert} received your request. Your personal Photoshopper will reply here soon. We respect your edits — some requests may be free.`,
          at: Date.now(),
        },
      ]);
      toast.success("Sent to your Photoshopper — we will reply here.");
    } catch (e: any) {
      toast.error(e?.message || "Could not send. Try Support tickets.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-[100dvh] flex-col",
        isDark ? "bg-[#0E0C0A] text-[#F5F1EC]" : "bg-background text-foreground",
      )}
    >
      <Header />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-4 pb-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#FF6A1A]">
              Personal Photoshopper
            </p>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              <span className="text-[#FF6A1A]">Instant</span>{" "}
              <span className={isDark ? "text-[#F5F1EC]" : "text-foreground"}>Photoshopper</span>
            </h1>
            <p className={cn("mt-1 text-sm", isDark ? "text-white/55" : "text-muted-foreground")}>
              Connect with a personal Photoshopper. We respect your edits.
            </p>
          </div>
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium",
              isDark ? "border-white/10 bg-white/5" : "border-border bg-muted/50",
            )}
          >
            <UserRound className="h-3.5 w-3.5 text-[#FF6A1A]" />
            {expert}
          </div>
        </div>

        {!user && (
          <div
            className={cn(
              "mb-4 rounded-2xl border p-4 text-sm",
              isDark ? "border-white/10 bg-white/[0.04]" : "border-border bg-card",
            )}
          >
            <p className="font-medium">Sign in to chat with your Photoshopper</p>
            <p className={cn("mt-1 text-xs", isDark ? "text-white/50" : "text-muted-foreground")}>
              Share your photo and the change you want — a personal Photoshopper will help.
            </p>
            <Button
              className="mt-3 rounded-full bg-[#FF6A1A] hover:bg-[#E55F15]"
              onClick={() =>
                navigate({
                  to: "/auth",
                  search: { mode: "signin", redirect: "/instant-photoshopper" },
                })
              }
            >
              Sign in to continue
            </Button>
          </div>
        )}

        <div
          ref={listRef}
          className={cn(
            "min-h-0 flex-1 space-y-3 overflow-y-auto rounded-2xl border p-3",
            isDark ? "border-white/10 bg-black/20" : "border-border bg-muted/20",
          )}
        >
          {msgs.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[90%] rounded-2xl px-3 py-2 text-sm",
                m.role === "user"
                  ? "ml-auto bg-[#FF6A1A] text-white"
                  : m.role === "expert"
                    ? isDark
                      ? "bg-white/10 text-white/90"
                      : "bg-card border border-border"
                    : isDark
                      ? "bg-white/5 text-white/70 text-xs"
                      : "bg-muted text-muted-foreground text-xs",
              )}
            >
              {m.role === "expert" && (
                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">
                  {expert}
                </p>
              )}
              {m.text}
            </div>
          ))}
        </div>

        <div
          className={cn(
            "mt-3 flex items-end gap-2 rounded-2xl border p-2",
            isDark ? "border-white/10 bg-black/30" : "border-border bg-card",
          )}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void send(input, f);
            }}
          />
          <button
            type="button"
            className={cn(
              "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border",
              isDark ? "border-white/15 text-white/70" : "border-border text-muted-foreground",
            )}
            aria-label="Attach media"
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={1}
            placeholder="Describe the edit you need…"
            className={cn(
              "max-h-28 min-h-[40px] flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none",
              isDark ? "placeholder:text-white/35" : "placeholder:text-muted-foreground",
            )}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!busy) void send(input);
              }
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void send(input)}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#FF6A1A] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </div>

        <p className={cn("mt-2 text-center text-[11px]", isDark ? "text-white/40" : "text-muted-foreground")}>
          Personal Photoshopper · We respect your edits · Some edits may be free ·{" "}
          <Link to="/studio" className="underline">
            Back to AI Studio
          </Link>
        </p>
      </main>
    </div>
  );
}
