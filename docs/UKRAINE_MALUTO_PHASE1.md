# Ukraine Maluto AI Paywall — Phase 1

**Branch:** `ukraine-maluto-paywall`

## Goal
Give Ukrainian visitors (geo = UA) access to Maluto AI **without login**, using pay-per-generation packs paid via PayPal. Limits are tied to IP address. Everything else (other countries, existing credit system) stays unchanged.

## What was added in Phase 1

### File: `src/lib/ukraine-maluto.ts`
- `isUkraineVisitor()` — detects UA via Cloudflare / Vercel headers
- `UKRAINE_MALUTO_PACKS` — pricing table:
  - 1 gen = $0.99
  - 2 gens = $1.70
  - 3 gens = $2.50
  - 5 gens = $3.50
  - 10 gens = $6.50
- `UA_MALUTO_STRINGS` — Ukrainian UI copy
- IP limit key helper
- 24-hour media TTL constant
- Adsterra placeholder

## Rules (must keep)
1. Only Ukraine (`cf-ipcountry === "UA"`)
2. No login required for this flow
3. Limits live on IP, not on user account
4. Uploads + generated images deleted within 24 hours
5. Existing Maluto credit/plan gate remains for everyone else
6. PayPal only (Phase 2)
7. Adsterra ads allowed only in this Ukraine flow

## Next (Phase 2)
- Paywall UI component
- PayPal checkout (needs Client ID + Secret)
- Server endpoint to grant remaining generations after payment
- Wire AutoEditPage to check Ukraine limit when visitor is UA
- Real Adsterra codes
- Temporary storage + cleanup job

## Phase 3
- Test geo, limits, payment, deletion
- PR review → merge to main only after approval
