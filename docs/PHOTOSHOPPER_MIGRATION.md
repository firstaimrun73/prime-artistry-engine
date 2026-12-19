# Instant Photoshopper migration notes

**Status:** SQL is documentation only. Claude must apply intentionally. The app currently stores job metadata as `META_JSON` inside `support_tickets.message` or `body`.

## Required long-term schema

See `supabase/migrations/20261220120000_photoshopper_jobs.sql` (proposed).

## Columns / concepts

- Payment references and amounts (`payment_status`, `quoted_total_usd`, `payment_ref`)
- Ticket-specific statuses for the workflow
- Photoshopper assignment (`assigned_to`)
- Ticket messages (customer/admin/photoshopper thread)
- Attachment metadata (`photo_paths`, `deliverable_paths`)
- Guest ticket ownership via email + optional `user_id`

## Security

- Private storage under `uploads/instant-photoshopper/*`
- Signed URLs only via admin server function
- Admin APIs use `assertAdmin`
- Paid status only after server-side PayPal capture amount check
