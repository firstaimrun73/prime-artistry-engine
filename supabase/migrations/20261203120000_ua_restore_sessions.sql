-- UA guest restore sessions (anonymous, no Auth MAU).
-- Tiny rows only: IDs, hashes, status, paths/URLs, timestamps.
-- NEVER store image bytes, base64, or large JSON here.
-- Files belong outside this table (prefer Vercel Blob; if Supabase Storage is used,
-- use a dedicated bucket ua-restore-temp with 24h lifecycle — never user-history buckets).

CREATE TABLE IF NOT EXISTS public.ua_restore_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL,
  status text NOT NULL DEFAULT 'created',
  mode text NOT NULL DEFAULT 'bw',
  upload_path text NULL,
  result_path text NULL,
  paypal_order_id text NULL,
  generation_count integer NOT NULL DEFAULT 0,
  ip_hash text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz NULL,
  completed_at timestamptz NULL,
  expires_at timestamptz NOT NULL,
  CONSTRAINT ua_restore_sessions_status_check CHECK (
    status = ANY (
      ARRAY[
        'created',
        'uploaded',
        'awaiting_payment',
        'paid',
        'processing',
        'done',
        'failed',
        'refunded',
        'expired'
      ]::text[]
    )
  ),
  CONSTRAINT ua_restore_sessions_mode_check CHECK (mode = ANY (ARRAY['bw', 'colour']::text[])),
  CONSTRAINT ua_restore_sessions_generation_count_check CHECK (
    generation_count >= 0 AND generation_count <= 1
  )
);

-- One public token maps to one row (hash only; raw token never stored).
CREATE UNIQUE INDEX IF NOT EXISTS ua_restore_sessions_token_hash_uidx
  ON public.ua_restore_sessions (token_hash);

-- Webhook idempotency: duplicate PayPal order must not double-pay / double-run.
CREATE UNIQUE INDEX IF NOT EXISTS ua_restore_sessions_paypal_order_uidx
  ON public.ua_restore_sessions (paypal_order_id)
  WHERE paypal_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ua_restore_sessions_expires_at_idx
  ON public.ua_restore_sessions (expires_at);

CREATE INDEX IF NOT EXISTS ua_restore_sessions_status_idx
  ON public.ua_restore_sessions (status);

-- Rate-limit lookups: sessions per IP hash in a time window.
CREATE INDEX IF NOT EXISTS ua_restore_sessions_ip_created_idx
  ON public.ua_restore_sessions (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;

ALTER TABLE public.ua_restore_sessions ENABLE ROW LEVEL SECURITY;

-- No policies for anon / authenticated. Service role bypasses RLS.
REVOKE ALL ON public.ua_restore_sessions FROM anon, authenticated, public;
GRANT ALL ON public.ua_restore_sessions TO service_role;

COMMENT ON TABLE public.ua_restore_sessions IS
  'Anonymous UA Maluto restore sessions. Service role only. 24h retention.';

/*
ROLLBACK (run manually if needed):

DROP INDEX IF EXISTS public.ua_restore_sessions_ip_created_idx;
DROP INDEX IF EXISTS public.ua_restore_sessions_status_idx;
DROP INDEX IF EXISTS public.ua_restore_sessions_expires_at_idx;
DROP INDEX IF EXISTS public.ua_restore_sessions_paypal_order_uidx;
DROP INDEX IF EXISTS public.ua_restore_sessions_token_hash_uidx;
DROP TABLE IF EXISTS public.ua_restore_sessions;
*/
