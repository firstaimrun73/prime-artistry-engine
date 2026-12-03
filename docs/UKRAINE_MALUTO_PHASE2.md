# Ukraine Maluto — Phase 2 progress

Branch: `ukraine-maluto-paywall`

## Done
- `UkraineAdsterraBanner` — Adsterra only for Ukraine Maluto flow
- `UkraineMalutoPaywall` — pricing packs UI + Ukrainian copy + Adsterra slot
- `UkraineMalutoGate` — wraps the Maluto route; non-UA visitors completely unaffected
- Client limit helpers (`ukraine-maluto-client.ts`)
- PayPal placeholder helpers
- Route `/studio/image/auto-edit` now goes through the gate

## Still needed before live payments
1. Real PayPal Client ID + Secret
2. Server endpoint that verifies PayPal capture and stores IP limit
3. Real geo header injection (Cloudflare `cf-ipcountry`)
4. 24h media cleanup job
5. Make AutoEditPage generation path consume Ukraine limit when remaining > 0 (no login)

## Safety
All new code is isolated. Other countries keep original credit + login Maluto behavior.
