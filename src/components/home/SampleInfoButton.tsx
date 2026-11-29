import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { useAuth } from "@/lib/auth";

/** Info (i) on discovery cards: guests get auth gate; signed-in open sample. */
export function SampleInfoButton({ sampleId }: { sampleId: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (user) {
            navigate({ to: "/sample/$id", params: { id: sampleId } });
          } else {
            setOpen(true);
          }
        }}
        className="grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md"
        aria-label="Sample information"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sample-auth-gate-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="sample-auth-gate-title" className="text-base font-bold text-foreground">
              Sign in to view full media
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Previews are free to browse. Full photo and video viewing requires a free Motio2edit
              account.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/auth"
                search={{ mode: "signup" as const, redirect: "/" }}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
                onClick={() => setOpen(false)}
              >
                Get started — create account
              </Link>
              <Link
                to="/auth"
                search={{ mode: "signin" as const, redirect: "/" }}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted/50"
                onClick={() => setOpen(false)}
              >
                Sign in
              </Link>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                Keep browsing previews
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
