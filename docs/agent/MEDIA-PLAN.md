# Media plan — every image and video slot in the theme

Updated 30 Nov 2026. No Higgsfield credits have been spent (balance read: 355.84). Nothing has been uploaded to Shopify Files, because the store refuses API access until it is reactivated.

## What exists in the founder's Higgsfield library

All brand films are AI-generated and **portrait 9:16**. Wherever one is shown, the theme prints the caption "Film generat cu AI".

| Film | Size · length | Shows | Used for today |
|---|---|---|---|
| teal python jacket, scales and zip macro | 1080 × 1920 · 13 s | AI mood film | Home hero film |
| teal python jacket | 480 × 854 · 13 s | AI mood film | Home tile "Runway" |
| bags on a black pedestal, spotlights | 1080 × 1920 · 18 s | AI mood film | Home tile "The Vault" |
| monitor lizard, desert | 1080 × 1920 · 30 s | AI mood film | Home tile "LZRD Collection" |
| dark boutique, jackets and bags | 1080 × 1920 · 4 s | AI mood film | not wired in the theme (preview only: About hero) |
| copper "dp" monogram with python | 1080 × 1920 · 4 s | AI mood film | not wired |
| hands with red lizard card holder | 1080 × 1920 · 7 s and 28 s | product films | not wired (product media belongs to the product) |
| low-resolution spares (480 × 854) | several | — | not used |

Product photos (uploads): card holders (6 colours), bifold wallet, bowling bags (4), totes (4), round vanity bags (3), watch straps (6). **The round vanity cases in the brown ostrich look, the cream ostrich look and the pale-pink croc look are embossed cowhide, not genuine exotic leather** — they must never appear in a "genuine exotic" context. Library items 52–60 are unrelated to the brand and are never used.

## Slots

| # | Slot (where it is set) | Shape and size | Filled with | Gap / next step |
|---|---|---|---|---|
| 1 | Home hero film — `templates/index.json` → Home: Hero film → "Direct MP4 URL" | full screen, `object-fit: cover`; ideal 1920 × 1080 landscape for desktops plus a portrait crop for phones, 6–10 s, no audio, every frame a keyframe | teal python jacket film, **hot-linked from the Higgsfield CDN** | (a) re-host on Shopify Files after the store is unlocked; (b) the film is portrait, so desktops see a narrow band of it — a landscape master is a proposal (needs credits) |
| 2 | Home hero poster — same section → "Poster / still image" | 2000 px wide, same framing as the film | empty → the theme draws a generated python-scale texture | Needed: it is what visitors see with reduced motion, data-saver, no JavaScript, and before the film has loaded. A frame exported from the film is enough (no credits) |
| 3 | Home tiles ×3 — Home: Collections → each tile "Video MP4 URL" / "Image" | 4:3 (the wide tile is 21:9 on desktops), 1400 px wide | three films, hot-linked from the Higgsfield CDN; no images | Each tile needs an image: without one the tile is black until the film plays (and stays black with reduced motion). A frame from each film is enough. Re-host the films |
| 4 | About page hero and media blocks — `page.about` → Story → hero image/video, "media" blocks | hero full width; blocks 4:5 or 16:9 | empty | Optional. The boutique film and the pedestal film fit; choose and upload after unlock |
| 5 | Guide comparison (genuine vs embossed) — `page.guide` → "Comparison video / image" | 16:9 | empty → block hidden | Optional; must show real products truthfully |
| 6 | Runway look cut-outs — `collection.runway` → each "look" block → "Model cut-out", or product metafield `donpiton.model_cutout` | transparent PNG, full figure, about 1200 × 2400 | empty → the section draws its own neutral silhouettes | Real cut-outs need photos of the actual garments on a figure. Generating them risks inventing products (brief 10.3) — founder decision |
| 7 | Vault turntable film — product metafield `donpiton.scrub_video` / `donpiton.scrub_video_url` | square or 4:5, 4–6 s, every frame a keyframe | empty → the Vault shows the product's featured photo | A turntable film per bag must show the real bag accurately; proposal only |
| 8 | Product media | 4:5 photos, 1200 × 1500 or larger | in the Higgsfield library, not yet on the products | Founder attaches (or approves me attaching) each photo to its product; mapping list to follow when the store is reachable |
| 9 | Collection images | 4:5 (collection list), 16:9 header | Shopify collection data — none yet | Founder / after unlock |
| 10 | Social sharing image — Theme settings → Logo & favicon → "Social sharing image" (new) | 1200 × 630 | empty → pages without their own image share without a picture | A dark still with the logo placed by the theme owner (never AI-drawn lettering) |
| 11 | Logo and favicon — Theme settings → Logo & favicon | SVG/PNG; favicon 180 × 180 | empty → the built-in "dp" monogram is drawn; no favicon | Founder uploads the real logo file and a square favicon |
| 12 | ANPC SAL pictogram — Theme settings → Trader identity → ANPC | 250 × 50 | empty → a working text link to reclamatiisal.anpc.ro | Founder downloads the official file from anpc.ro |
| 13 | Harmonised legal-guarantee notice — Theme settings → Legal guarantee notice | official EU graphic (Regulation (EU) 2025/1960, Annex I), Romanian | empty → a text line | **Required since 27 Sept 2026**; founder downloads the official Romanian notice from the European Commission |
| 14 | Article images | 16:9 | Shopify article data — none | Founder |

## Truthfulness checks applied

- The AI films are mood pieces and carry the "Film generat cu AI" caption; none is presented as a photo of a purchasable product.
- No slot shows an embossed product next to a genuine-exotic statement. Material statements come only from each product's own `dp` fields.
- No generated people, reviews or logos.

## Proposals that would need Higgsfield credits (not run — each needs the founder's explicit yes with a quote)

1. A landscape 16:9 master of the home film for desktops.
2. Per-bag turntable films for the Vault (only from real product photos, checked against them).

Stills for slots 2, 3 and 10 can be exported from the existing films at no credit cost once the files can be downloaded and uploaded to Shopify Files.
