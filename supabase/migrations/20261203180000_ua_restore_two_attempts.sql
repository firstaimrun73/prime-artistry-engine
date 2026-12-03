-- UA restore: one payment allows up to 2 restoration attempts. No auto-refund.
-- Safe to apply after 20261203120000_ua_restore_sessions.sql

ALTER TABLE public.ua_restore_sessions
  DROP CONSTRAINT IF EXISTS ua_restore_sessions_generation_count_check;

ALTER TABLE public.ua_restore_sessions
  ADD CONSTRAINT ua_restore_sessions_generation_count_check
  CHECK (generation_count >= 0 AND generation_count <= 2);

COMMENT ON TABLE public.ua_restore_sessions IS
  'Anonymous UA Maluto restore sessions. Service role only. 24h retention. Max 2 generations per paid session.';
