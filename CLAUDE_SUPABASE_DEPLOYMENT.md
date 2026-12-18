# Claude Supabase Deployment — Instant Photoshopper

**Do not put secrets in SQL.**  
**Do not apply until you have reviewed this package.**  
App branch: `fix/mobile-prompt-instant-photoshopper`

## 1. Goal

Create Instant Photoshopper messaging tables, RLS, Realtime publication, and a media cleanup RPC. Chat attachments use the existing Supabase Storage bucket `uploads` (not personal Cloudflare R2).

## 2. Required extensions

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

Optional (for scheduled cleanup via `pg_cron` if available):

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
```

## 3. Execution order

1. `supabase/migrations/20261218050000_photoshopper_messaging.sql`
2. `supabase/migrations/20261218050100_photoshopper_cleanup.sql`

If `ALTER PUBLICATION supabase_realtime ADD TABLE ...` errors because the table is already published, continue.

## 4. Messaging migration

Creates `photoshopper_jobs` and `photoshopper_messages`, indexes, RLS, grants, Realtime publication.

Statuses: `new_request`, `reviewing`, `price_quoted`, `awaiting_customer_approval`, `payment_pending`, `in_progress`, `completed`, `cancelled`

## 5. Cleanup RPC

`public.cleanup_photoshopper_media(temp_days, deliverable_days, abandoned_days)` clears attachment URLs on old cancelled/completed jobs.

```sql
REVOKE ALL ON FUNCTION public.cleanup_photoshopper_media(int, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_photoshopper_media(int, int, int) TO service_role;
```

Optional cron (if `pg_cron` enabled):

```sql
SELECT cron.schedule(
  'cleanup-photoshopper-media',
  '15 3 * * *',
  $$SELECT public.cleanup_photoshopper_media(14, 30, 7);$$
);
```

## 6. Storage

- Bucket: `uploads`
- Paths: `instant-photoshopper/{userId}/...` and `instant-photoshopper/deliverables/{userId}/...`
- Do not use personal Cloudflare R2 for chat media.

## 7. Environment variables (Vercel — not SQL)

| Variable | Purpose |
|----------|---------|
| `RESEND_API_KEY` | Email delivery |
| `SUPPORT_EMAIL` | From / support |
| `ADMIN_EMAIL` | Team new-request alerts |
| `EMAIL_FROM` | Optional From override |

Do not invent addresses. Confirm in Vercel settings.

## 8. Dashboard

1. Publications → supabase_realtime includes both tables.
2. Storage policies allow authenticated uploads under `instant-photoshopper/`.

## 9. Verification

```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('photoshopper_jobs', 'photoshopper_messages');

SELECT relname, relrowsecurity FROM pg_class
WHERE relname IN ('photoshopper_jobs', 'photoshopper_messages');

SELECT proname FROM pg_proc WHERE proname = 'cleanup_photoshopper_media';
```

## 10. Rollback

```sql
DROP FUNCTION IF EXISTS public.cleanup_photoshopper_media(int, int, int);
DROP TABLE IF EXISTS public.photoshopper_messages;
DROP TABLE IF EXISTS public.photoshopper_jobs;
```

## 11. App routes

- Customer: `/instant-photoshopper`
- Team: `/admin/photoshopper`

Messaging fails until migrations are applied.
