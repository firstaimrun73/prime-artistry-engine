/**
 * Admin-only Instant Photoshopper ticket board.
 * Authorization enforced in server functions (assertAdmin).
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import {
  listPhotoshopperTicketsAdmin,
  updatePhotoshopperTicketAdmin,
  signPhotoshopperPathAdmin,
} from "@/lib/photoshopper.functions";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/photoshopper")({
  component: AdminPhotoshopperPage,
});

type TicketRow = {
  id: string;
  code: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  descriptionPreview: string;
  meta: any;
};

function AdminPhotoshopperPage() {
  const listFn = useServerFn(listPhotoshopperTicketsAdmin);
  const updateFn = useServerFn(updatePhotoshopperTicketAdmin);
  const signFn = useServerFn(signPhotoshopperPathAdmin);
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TicketRow | null>(null);
  const [note, setNote] = useState("");
  const [assignee, setAssignee] = useState("");
  const [status, setStatus] = useState("");
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await listFn();
      setRows(data as TicketRow[]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = (t: TicketRow) => {
    setSelected(t);
    setNote("");
    setAssignee(String(t.meta?.assignedTo || ""));
    setStatus(t.status || "open");
    setQuote(String(t.meta?.revisedQuoteUsd ?? t.meta?.quotedTotalUsd ?? ""));
  };

  const save = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await updateFn({
        data: {
          ticketId: selected.id,
          status: status || undefined,
          assignedTo: assignee || null,
          adminNote: note || undefined,
          revisedQuoteUsd: quote ? Number(quote) : undefined,
        },
      });
      toast.success("Ticket updated");
      setNote("");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const previewPath = async (path: string) => {
    try {
      const { url } = await signFn({ data: { path } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open file");
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6A1A]">Admin</p>
            <h1 className="text-2xl font-semibold">Instant Photoshopper tickets</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin">Admin home</Link>
            </Button>
            <Button variant="outline" onClick={() => void load()} disabled={loading}>
              Refresh
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-foreground/50">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <ul className="space-y-2">
              {rows.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => open(t)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selected?.id === t.id
                        ? "border-[#FF6A1A] bg-[#FF6A1A]/10"
                        : "border-white/10 bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#FF6A1A]">{t.code}</span>
                      <span className="text-[11px] text-foreground/50">
                        {t.meta?.paymentStatus || "—"} · {t.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-foreground/60 line-clamp-2">
                      {t.meta?.customer?.fullName} · {t.meta?.serviceType} · {t.meta?.photoCount}{" "}
                      photo(s)
                    </p>
                  </button>
                </li>
              ))}
              {!rows.length && (
                <p className="text-sm text-foreground/50">No Instant Photoshopper tickets yet.</p>
              )}
            </ul>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              {!selected ? (
                <p className="text-sm text-foreground/50">Select a ticket to review.</p>
              ) : (
                <div className="space-y-3 text-sm">
                  <h2 className="text-lg font-semibold">{selected.code}</h2>
                  <p className="text-xs text-foreground/50">{selected.subject}</p>
                  <p>
                    <b>Customer:</b> {selected.meta?.customer?.fullName} (
                    {selected.meta?.customer?.email})
                  </p>
                  <p>
                    <b>Service:</b> {selected.meta?.serviceType} · <b>Payment:</b>{" "}
                    {selected.meta?.paymentStatus}
                    {selected.meta?.paymentRef ? ` · ${selected.meta.paymentRef}` : ""}
                  </p>
                  <p>
                    <b>Quote:</b> ${Number(selected.meta?.quotedTotalUsd || 0).toFixed(2)} USD
                  </p>
                  <div>
                    <b>Photos:</b>
                    <ul className="mt-1 space-y-1">
                      {(selected.meta?.photoPaths || []).map((p: string) => (
                        <li key={p}>
                          <button
                            type="button"
                            className="text-left text-xs text-[#FF6A1A] underline"
                            onClick={() => void previewPath(p)}
                          >
                            {p}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="text-xs text-foreground/50">Status</label>
                      <Input value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1" />
                    </div>
                    <div>
                      <label className="text-xs text-foreground/50">Assigned Photoshopper</label>
                      <Input
                        value={assignee}
                        onChange={(e) => setAssignee(e.target.value)}
                        className="mt-1"
                        placeholder="Name or email"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-foreground/50">Revised quote (USD)</label>
                      <Input value={quote} onChange={(e) => setQuote(e.target.value)} className="mt-1" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-foreground/50">Private admin note</label>
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" rows={3} />
                  </div>
                  <Button className="bg-[#FF6A1A] hover:bg-[#FF7A2E]" disabled={busy} onClick={() => void save()}>
                    {busy ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
