import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const call = async (body: object) => {
  const { data, error } = await supabase.functions.invoke("ps", { body });
  if (error) throw error;
  return data as any;
};

const card =
  "rounded-3xl border border-border bg-card/90 backdrop-blur-xl shadow-lg p-4";
const field =
  "w-full rounded-xl border border-border bg-background p-3 text-foreground";
const btn =
  "rounded-xl bg-rose-700 px-4 py-3 font-semibold text-white disabled:opacity-40";

const Avatar = ({ name }: { name: string }) => (
  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-rose-600 to-orange-400 text-lg font-bold text-white">
    {(name || "?")[0]?.toUpperCase()}
  </div>
);

function Chat({
  ticketId,
  admin,
  title,
}: {
  ticketId: string;
  admin: boolean;
  title: string;
}) {
  const [list, setList] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const add = (m: any) =>
    setList((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));

  useEffect(() => {
    setList([]);
    void supabase
      .from("ps_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("id", { ascending: false })
      .limit(50)
      .then(({ data }) => setList((data ?? []).reverse()));

    const ch = supabase
      .channel("ps-" + ticketId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "ps_messages",
          filter: `ticket_id=eq.${ticketId}`,
        },
        (p) => add(p.new),
      )
      .subscribe();

    const beat = () => {
      if (!admin && !document.hidden) void supabase.rpc("ps_seen");
    };
    beat();
    const timer = window.setInterval(beat, 60_000);
    return () => {
      void supabase.removeChannel(ch);
      window.clearInterval(timer);
    };
  }, [ticketId, admin]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [list]);

  const send = async (extra: object) => {
    const { data, error } = await supabase
      .from("ps_messages")
      .insert({ ticket_id: ticketId, from_admin: admin, ...extra })
      .select()
      .single();
    if (error) return setNote("Message not sent. Try again.");
    add(data);
    if (admin) {
      call({ action: "notify", ticketId }).catch(() =>
        setNote("Email alert failed."),
      );
    }
  };

  const upload = async (file?: File) => {
    if (!file) return;
    try {
      setNote(`Uploading ${file.name}. Keep this page open.`);
      const s = await call({
        action: "upload",
        ticketId,
        name: file.name,
        size: file.size,
        type: file.type,
      });
      const r = await fetch(s.url, { method: "PUT", body: file });
      if (!r.ok) throw new Error("upload");
      await send({ file_key: s.key, file_name: file.name });
      setNote("");
      call({ action: "file_sent", ticketId, key: s.key }).catch(() =>
        setNote("File saved, but the email alert failed."),
      );
    } catch {
      setNote("Upload failed. Use a photo, video, PSD or ZIP under 500 MB.");
    }
  };

  const open = async (key: string) => {
    const { url } = await call({ action: "download", ticketId, key });
    window.location.assign(url);
  };

  return (
    <div className={card}>
      <div className="mb-3 flex items-center gap-3">
        <Avatar name={title} />
        <b className="text-foreground">{title}</b>
      </div>
      <div className="h-[50vh] space-y-2 overflow-y-auto">
        {list.map((m) => (
          <div
            key={m.id}
            className={`w-fit max-w-[85%] break-words rounded-2xl px-4 py-2 ${
              m.from_admin === admin
                ? "ml-auto bg-rose-700 text-white"
                : "bg-secondary text-foreground"
            }`}
          >
            {m.file_key ? (
              <button
                type="button"
                className="underline"
                onClick={() => void open(m.file_key)}
              >
                Download {m.file_name}
              </button>
            ) : (
              m.body
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      {note && <p className="py-2 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-2 flex gap-2">
        <label className={btn + " cursor-pointer"}>
          ＋
          <input
            type="file"
            hidden
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <input
          className={field}
          value={text}
          maxLength={4000}
          placeholder="Type a message"
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="button"
          className={btn}
          disabled={!text.trim()}
          onClick={() => {
            void send({ body: text.trim() });
            setText("");
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}

export function Photoshopper() {
  const [signedIn, setSignedIn] = useState<boolean | undefined>();
  const [chat, setChat] = useState<any>();
  const [f, setF] = useState({
    request: "",
    photos: 1,
    videos: 0,
    country: "",
  });
  const [error, setError] = useState("");

  const load = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setSignedIn(!!user);
    if (user) {
      const { data } = await supabase.rpc("ps_my_chat");
      setChat(Array.isArray(data) ? data[0] : data?.[0] ?? data);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const submit = async () => {
    const { error: err } = await supabase.rpc("ps_submit", {
      p_request: f.request,
      p_photos: f.photos,
      p_videos: f.videos,
      p_country: f.country,
    });
    if (err) return setError("Request not sent. Try again.");
    call({ action: "new_ticket" }).catch(console.error);
    void load();
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-3xl font-bold text-foreground">Instant Photoshopper</h1>
      <p className="text-muted-foreground">
        A real editor for your photos and videos. Paid service, $12 to $1000,
        priced by the work and your country. Editor names are studio aliases.
        Every request has a permanent ID shown in chat and email.
      </p>

      {signedIn === false && (
        <Link
          to="/auth"
          search={{ mode: "signin", redirect: "/photoshopper" }}
          className={btn + " inline-block text-center"}
        >
          Sign in to start
        </Link>
      )}

      {signedIn && (!chat || chat.status === "closed") && (
        <div className={card + " space-y-3"}>
          <textarea
            className={field}
            rows={5}
            placeholder="What should we edit?"
            value={f.request}
            onChange={(e) => setF({ ...f, request: e.target.value })}
          />
          {(["photos", "videos"] as const).map((k) => (
            <label key={k} className="block text-sm text-muted-foreground">
              Number of {k}
              <input
                className={field + " mt-1"}
                type="number"
                min={0}
                value={f[k]}
                onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })}
              />
            </label>
          ))}
          <input
            className={field}
            placeholder="Your country"
            value={f.country}
            onChange={(e) => setF({ ...f, country: e.target.value })}
          />
          {error && <p className="text-rose-600">{error}</p>}
          <button
            type="button"
            className={btn}
            onClick={() => void submit()}
            disabled={
              !f.request.trim() || !f.country.trim() || f.photos + f.videos < 1
            }
          >
            Send request
          </button>
        </div>
      )}

      {chat?.status === "new" && (
        <div className={card + " flex gap-3 text-foreground"}>
          <Avatar name={chat.alias} />
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              ID #{chat.ticket_no}
            </p>
            <p>
              {chat.alias} has your request. We will email you the price. Chat
              and upload open after payment.
            </p>
          </div>
        </div>
      )}

      {chat?.status === "paid" && (
        <Chat
          ticketId={chat.id}
          admin={false}
          title={`${chat.alias} · ID #${chat.ticket_no}`}
        />
      )}
    </main>
  );
}

export function PhotoshopperAdmin() {
  const [rows, setRows] = useState<any[]>([]);
  const [sel, setSel] = useState<any>();
  const [price, setPrice] = useState("");

  const load = () =>
    void supabase
      .from("ps_tickets")
      .select("*")
      .order("last_message_at", { ascending: false })
      .limit(50)
      .then(({ data }) => setRows(data ?? []));

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (patch: object) => {
    const { data, error } = await supabase
      .from("ps_tickets")
      .update(patch)
      .eq("id", sel.id)
      .select()
      .single();
    if (error) return alert("Not saved. Price must be 12 to 1000.");
    setSel(data);
    load();
  };

  return (
    <main className="mx-auto max-w-2xl space-y-3 px-4 py-6">
      <h1 className="text-2xl font-bold">Instant Photoshopper · Admin</h1>
      <button type="button" className={btn} onClick={load}>
        Refresh
      </button>
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          className={card + " block w-full text-left"}
          onClick={() => {
            setSel(r);
            setPrice(r.price_usd ?? "");
          }}
        >
          <b>
            #{r.ticket_no} {r.name}
          </b>{" "}
          ({r.email})
          <br />
          {r.status} · {r.country} · {r.photos} photos, {r.videos} videos
        </button>
      ))}
      {sel && (
        <>
          <div className={card + " space-y-2"}>
            <b>
              #{sel.ticket_no} {sel.name} ({sel.email})
            </b>
            <p className="whitespace-pre-wrap text-sm">{sel.request}</p>
            <input
              className={field}
              type="number"
              placeholder="Price in USD"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className={btn}
                disabled={!price}
                onClick={() =>
                  void setStatus({
                    status: "paid",
                    price_usd: Number(price),
                  })
                }
              >
                Mark paid
              </button>
              <button
                type="button"
                className={btn}
                onClick={() => void setStatus({ status: "closed" })}
              >
                Close
              </button>
            </div>
          </div>
          <Chat
            key={sel.id}
            ticketId={sel.id}
            admin
            title={`#${sel.ticket_no} ${sel.name}`}
          />
        </>
      )}
    </main>
  );
}
