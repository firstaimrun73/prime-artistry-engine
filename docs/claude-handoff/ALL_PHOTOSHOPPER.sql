-- Instant Photoshopper jobs + messages (Supabase Realtime enabled)
CREATE TABLE IF NOT EXISTS public.photoshopper_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'new_request'
    CHECK (status IN (
      'new_request','reviewing','price_quoted','awaiting_customer_approval',
      'payment_pending','in_progress','completed','cancelled'
    )),
  quoted_price_cents integer,
  currency text DEFAULT 'USD',
  payment_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.photoshopper_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.photoshopper_jobs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('customer','team','system')),
  body text NOT NULL DEFAULT '',
  attachment_url text,
  attachment_name text,
  kind text DEFAULT 'chat',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_photoshopper_jobs_user ON public.photoshopper_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_photoshopper_jobs_status ON public.photoshopper_jobs(status);
CREATE INDEX IF NOT EXISTS idx_photoshopper_messages_job ON public.photoshopper_messages(job_id);

ALTER TABLE public.photoshopper_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photoshopper_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own photoshopper jobs" ON public.photoshopper_jobs;
CREATE POLICY "Users read own photoshopper jobs" ON public.photoshopper_jobs
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own photoshopper jobs" ON public.photoshopper_jobs;
CREATE POLICY "Users insert own photoshopper jobs" ON public.photoshopper_jobs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own photoshopper messages" ON public.photoshopper_messages;
CREATE POLICY "Users read own photoshopper messages" ON public.photoshopper_messages
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own photoshopper messages" ON public.photoshopper_messages;
CREATE POLICY "Users insert own photoshopper messages" ON public.photoshopper_messages
  FOR INSERT WITH CHECK (auth.uid() = user_id AND sender_role = 'customer');

GRANT SELECT, INSERT, UPDATE ON public.photoshopper_jobs TO authenticated;
GRANT SELECT, INSERT ON public.photoshopper_messages TO authenticated;
GRANT ALL ON public.photoshopper_jobs TO service_role;
GRANT ALL ON public.photoshopper_messages TO service_role;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.photoshopper_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.photoshopper_jobs;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ========== CLEANUP RPC ==========
CREATE OR REPLACE FUNCTION public.cleanup_photoshopper_media(temp_days int DEFAULT 14, deliverable_days int DEFAULT 30, abandoned_days int DEFAULT 7)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_msgs int := 0;
BEGIN
  UPDATE public.photoshopper_messages m
  SET attachment_url = NULL, attachment_name = NULL
  FROM public.photoshopper_jobs j
  WHERE m.job_id = j.id
    AND j.status = 'cancelled'
    AND j.updated_at < now() - (abandoned_days || ' days')::interval
    AND m.attachment_url IS NOT NULL;
  GET DIAGNOSTICS deleted_msgs = ROW_COUNT;

  UPDATE public.photoshopper_messages m
  SET attachment_url = NULL, attachment_name = NULL
  FROM public.photoshopper_jobs j
  WHERE m.job_id = j.id
    AND j.status = 'completed'
    AND j.completed_at IS NOT NULL
    AND j.completed_at < now() - (deliverable_days || ' days')::interval
    AND m.attachment_url IS NOT NULL;

  RETURN jsonb_build_object('attachment_clears', deleted_msgs, 'ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_photoshopper_media(int, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_photoshopper_media(int, int, int) TO service_role;
