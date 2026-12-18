-- Retention cleanup helper (call via pg_cron or edge schedule)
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
