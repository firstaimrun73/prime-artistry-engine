# Motio2edit — Advertisement placement inventory

Do **not** add new placements without checking this file. Duplicate slots harm UX and revenue quality.

## Provider stack (existing)

- Adsterra banners (`AdsterraBanner`, `AdsterraResponsiveBanner`)
- Direct-link / offer units (`DirectLinkAd`)
- Monetag free-user loaders (vignette / in-page push — frequency capped)
- Policy gate: `AdPolicyGate` (paid plans ad-free where configured)
- Containers: `ResponsiveBanner`, `InContentAd`, `FooterAd`, `SidebarAd`, `AdContainer`

## Placement map

| ID | Placement key | Surface | Notes |
|----|---------------|---------|--------|
| A | `home-tools` | Discover homepage | After tools row — `SignedInHomeBody` |
| B | `home-upper` | Discover homepage | Direct link, compact |
| B2 | `home-mid` | Discover homepage | In-content 300×250 + link |
| B3 | `home-lower` | Discover homepage | Lower responsive banner |
| C | `studio-workspace-top` | Studio `/editor` shell | **Outside** prompt / Generate / upload / mic |
| C2 | `studio-mid` / `studio-bottom` | Signed-in studio cards | Existing |
| C3 | `studio-launcher` | Legacy launcher | Avoid new uses; launcher removed |
| D | `sample-detail` | Sample detail | Compact direct link |
| E | `workspace-upper` | Signed-in workspace | Compact |
| — | Monetag routes | Free signed-in only | Route-gated in loader |

## Rules

1. Never place ads over prompt composer, Generate, Upload, or Microphone.
2. Paid / ad-free entitlements must hide placements via existing policy helpers.
3. Reserve min-height on banner wrappers to reduce CLS where possible.
4. Prefer one studio placement at a time; do not stack C + C2 on the same viewport without need.
5. New keys must be added to this inventory in the same PR.

## Added in Studio restructure

- `studio-workspace-top` — compact responsive banner under Image|Video toggle, free plans only.
