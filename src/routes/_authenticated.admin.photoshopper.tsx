/**
 * Motion9 Instant Photoshopper inbox — team replies, status, deliverables.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminGate } from "@/components/admin/AdminGate";
import { Button } from "@/components/ui/button";
import {
  JOB_STATUSES,
  listPhotoshopperJobMessages,
  listPhotoshopperJobsAdmin,
  sendPhotoshopperTeamMessage,
  updatePhotoshopperJobStatus,
} from "@/lib/instant-photoshopper.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Paperclip, Send } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/photoshopper")({
  component: () => (
    <AdminGate>
      <PhotoshopperAdminPage />
    </AdminGate>
  ),
});

const STATUS_LABEL: Record<string, string> = {
  new_request: "New Request",
  reviewing: "Reviewing",
  price_quoted: "Price Quoted",
  awaiting_customer_approval: "Awaiting Customer Approval",
  payment_pending: "Payment Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

function PhotoshopperAdminPage() {
  const listJobs = useServerFn(listPhotoshopperJobsAdmin);
  const listMsgs = useServerFn(listPhotoshopperJobMessages);
  const sendTeam = useServerFn(sendPhotoshopperTeamMessage);
  const updateStatus = useServerFn(updatePhotoshopperJobStatus);

  const [jobs, setJobs] = useState<any[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [job, setJob] = useState<any | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [quoteCents, setQuoteCents] = useState("");

  const refreshJobs = useCallback(async () => {
    try {
      const res = await listJobs({ data: {} });
      setJobs(res.jobs || []);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load jobs");
    }
  }, [listJobs]);

  const loadThread = useCallback(
    async (jobId: string) => {
      setSelected(jobId);
      try {
        const res = await listMsgs({ data: { jobId } });
        setMessages(res.messages || []);
        setJob(res.job);
      } catch (e: any) {
        toast.error(e?.message || "Failed to load thread");
      }
    },
    [listMsgs],
  );

  useEffect(() => {
    void refreshJobs();
  }, [refreshJobs]);

  useEffect(() => {
    if (!selected) return;
    const channel = supabase
      .channel(`ip-admin-${selected}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "photoshopper_messages" },
        (payload) => {
          const r = payload.new as any;
          if (r?.job_id === selected) {
            setMessages((m) => (m.some((x) => x.id === r.id) ? m : [...m, r]));
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selected]);

  const onSend = async (kind: "chat" | "deliverable" = "chat", attachmentUrl?: string, attachmentName?: string) => {
    if (!selected || (!reply.trim() && !attachmentUrl)) return;
    setBusy(true);
    try {
      await sendTeam({
        data: {
          jobId: selected,
          message: reply.trim() || (attachmentName ? `Deliverable: ${attachmentName}` : "Attachment"),
          attachmentUrl: attachmentUrl ?? null,
          attachmentName: attachmentName ?? null,
          kind,
        },
      });
      setReply("");
      await loadThread(selected);
      await refreshJobs();
    } catch (e: any) {
      toast.error(e?.message || "Send failed");
    } finally {
      setBusy(false);
    }
  };

  const onStatus = async (status: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      const payload: any = { jobId: selected, status };
      if (status === "price_quoted" && quoteCents) {
        payload.quotedPriceCents = Math.round(parseFloat(quoteCents) * 100);
        payload.currency = "USD";
      }
      if (status === "in_progress") {
        payload.paymentVerified = true;
      }
      await updateStatus({ data: payload });
      await loadThread(selected);
      await refreshJobs();
      toast.success(`Status → ${STATUS_LABEL[status] || status}`);
    } catch (e: any) {
      toast.error(e?.message || "Status update failed");
    } finally {
      setBusy(false);
    }
  };

  const onUploadDeliverable = async (file: File) => {
    if (!selected || !job) return;
    setBusy(true);
    try {
      const path = `instant-photoshopper/deliverables/${job.user_id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
      const { error } = await supabase.storage.from("uploads").upload(path, file, { upsert: false });
      if (error) throw error;
      const { data: pub } = supabase.storage.from("uploads").getPublicUrl(path);
      await onSend("deliverable", pub?.publicUrl || path, file.name);
    } catch (e: any) {
      toast.error(e?.message || "Upload failed");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-6xl flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Instant Photoshopper inbox</h1>
          <p className="text-sm text-muted-foreground">Motion9 team · customer requests</p>
        </div>
        <Link to="/admin" className="text-sm text-primary hover:underline">
          ← Admin
        </Link>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[320px_1fr]">
        <div className="max-h-[70vh] space-y-2 overflow-y-auto rounded-xl border border-border p-2">
          {jobs.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">No jobs yet (tables may need migration).</p>
          )}
          {jobs.map((j) => (
            <button
              key={j.id}
              type="button"
              onClick={() => void loadThread(j.id)}
              className={cn(
                "w-full rounded-lg border px-3 py-2 text-left text-sm transition",
                selected === j.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50",
              )}
            >
              <p className="font-medium truncate">
                {j.profiles?.display_name || j.profiles?.email || j.user_id?.slice(0, 8)}
              </p>
              <p className="text-[11px] text-muted-foreground">{STATUS_LABEL[j.status] || j.status}</p>
            </button>
          ))}
        </div>

        <div className="flex min-h-[70vh] flex-col rounded-xl border border-border">
          {!selected ? (
            <p className="m-auto text-sm text-muted-foreground">Select a conversation</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
                <span className="text-xs font-semibold text-muted-foreground">Status</span>
                <select
                  className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                  value={job?.status || "new_request"}
                  onChange={(e) => void onStatus(e.target.value)}
                  disabled={busy}
                >
                  {JOB_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Quote USD"
                  value={quoteCents}
                  onChange={(e) => setQuoteCents(e.target.value)}
                  className="w-28 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !quoteCents}
                  onClick={() => void onStatus("price_quoted")}
                >
                  Send quote
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-1 text-xs text-primary">
                  <Paperclip className="h-3.5 w-3.5" />
                  Deliverable
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadDeliverable(f);
                    }}
                  />
                </label>
              </div>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                      m.sender_role === "customer"
                        ? "ml-auto bg-[#FF6A1A] text-white"
                        : m.sender_role === "team"
                          ? "bg-muted"
                          : "bg-muted/50 text-xs text-muted-foreground",
                    )}
                  >
                    <p className="text-[10px] font-semibold uppercase opacity-70">{m.sender_role}</p>
                    {m.body}
                    {m.attachment_url && (
                      <a href={m.attachment_url} target="_blank" rel="noreferrer" className="mt-1 block text-[11px] underline">
                        {m.attachment_name || "File"}
                      </a>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 border-t border-border p-2">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={2}
                  placeholder="Reply as Motion9 team…"
                  className="min-h-[44px] flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none"
                />
                <Button disabled={busy} className="bg-[#FF6A1A] hover:bg-[#E55F15]" onClick={() => void onSend("chat")}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
