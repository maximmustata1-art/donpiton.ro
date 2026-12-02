# Audit — summary

Audited 30 Nov – 1 Dec 2026 on branch `dp/complete-store`. Every theme file was read in full by one of six lane audits, and every template was rendered and exercised in Chrome. The Shopify store refuses API access (billing lock), so nothing could be checked on Shopify itself; see "What could not be audited".

The detail, with file and line, a failure scenario and the fix for each finding, is in the lane files:

| Lane | File | P0 | P1 | P2 | P3 |
|---|---|---|---|---|---|
| Document head, home, settings, locales, media | `audit/head-home-settings.md` | 0 | 3 | 8 | 7 |
| Header, menu, search, footer, cart | `audit/chrome-cart.md` | 0 | 4 | 6 | 15 |
| Collections, search page, 404, product card, price | `audit/catalogue.md` | 0 | 1 | 6 | 16 |
| Runway and Vault | `audit/runway-vault.md` | 0 | 2 | 20 | 13 |
| Product page | `audit/product.md` | 0 | 2 | 11 | 12 |
| Content and system pages | `audit/pages.md` | 1 | 5 | 12 | 7 |
| **Total** | | **1** | **17** | **63** | **70** |

Severity: P0 blocks selling or breaks the law · P1 breaks a journey or feature, or shows fake content · P2 visible defect or missing state · P3 polish.

Separately, rendering every template surfaced eleven defects that would also break on Shopify (the Vault stage never rendering, the search page and the 404 page being invisible, and others). They were fixed first: `audit/rendered-preview.md`.

## The findings that mattered most

- **P0 — withdrawal acknowledgement.** The law requires an email acknowledgement to the customer. Shopify's contact form only emails the store, so this needs a mailbox auto-reply, a Flow automation or a forms service. It is a founder input; the theme no longer claims an email was sent unless the founder confirms the service sends one.
- **P1 — fake or unverified content shown to customers.** There were 50+ "[de completat]" placeholders (FAQ, guide, contact, withdrawal). There were also invented business facts: payment methods including cash on delivery, a delivery promise, "partner workshops", a site-wide origin statement, a same-day damage-reporting condition, a permit statement and a made-to-measure withdrawal exclusion.
- **P1 — broken journeys:**
  - The language switch posted the wrong field, so it never worked.
  - Without JavaScript the product form always added the first variant.
  - The withdrawal form did not work without JavaScript, and Enter sent it unconfirmed.
  - The cart drawer never received focus.
  - The Runway autoplay stole keyboard focus and could not be paused on phones.
  - The product-safety (GPSR) block printed a "to be completed before launch" sentence.
- **P1 — prices.** Reductions were shown against the compare-at price. The EU Court of Justice (C-330/23, 2024) requires the 30-day lowest price as the reference.
- **P1 — home film.** The whole film downloaded for every visitor, including those who never see it. It is also hot-linked from the Higgsfield CDN instead of Shopify.

## Static checks (brief 7.2)

`tools/check_theme.py` covers schemas, setting usage, templates and section groups, locale parity and plurals, Liquid tag balance, render/section/asset references, `{% doc %}` placement, placeholders, cedilla letters and `<img>` alt attributes. At the start: 63 errors, all placeholders except one stale setting reference. Now: **0 errors, 0 warnings.** The remaining INFO lines are sections without presets (template-only sections by design) and settings the code reads indirectly.

Theme Check (Shopify CLI) could not run: package installs are blocked in this workspace.

## Compliance (brief section 9) — status and sources

| Requirement | Status | Source checked |
|---|---|---|
| Trader identity in the footer (9.1) | Built from theme settings, each line hidden when empty. **Values are founder inputs.** | Law 365/2002, OG 21/1992 (brief) |
| ANPC SAL instead of SOL/ODR (9.2) | Text link to reclamatiisal.anpc.ro on every page; image when uploaded; no ODR link anywhere | ANPC Order 270/2026 (financialintelligence.ro, informat.ro reports) |
| Online withdrawal function (9.3) | Footer link on every page labelled „Retrageți-vă din contract aici"; two-step form with „Confirmați retragerea"; works without JavaScript; on-screen confirmation with date, time and time zone. **Acknowledgement email is a founder input.** | OUG 18/2026 amending OUG 34/2014; Directive (EU) 2023/2673 art. 11a (avocatnet.ro, puterea.ro, law-firm summaries). Exact confirmation wording to be confirmed by a lawyer. |
| Prices incl. VAT, Omnibus (9.4) | VAT note follows the tax setting; reductions only against `donpiton.lowest_price_30d` | Directive 98/6/EC art. 6a; CJEU C-330/23 |
| GPSR (9.5) | Product block from `donpiton.gpsr`, or the store-wide setting; hidden when empty. **Data is a founder input.** | Regulation (EU) 2023/988 |
| Legal guarantee (9.6) | Text notice on the product page. **The official harmonised notice (required since 27 Sept 2026) is a founder upload.** | OUG 140/2021; Implementing Regulation (EU) 2025/1960 (eur-lex) |
| Privacy and consent (9.7) | Every form has a privacy line; marketing consent unticked; no tracking in the theme | GDPR; Law 506/2004 |
| Accessibility (9.8) | Built to WCAG 2.2 AA; see the lane audits | EAA / Romanian transposition |

## Performance (brief 8.19) — static review

- The home film no longer downloads for reduced-motion, data-saver or no-JavaScript visitors. It is portrait 9:16, hot-linked, and not encoded for scrubbing: re-host it on Shopify and re-encode it with short keyframes (founder decision).
- Template CSS and JS load only on their templates; every script is deferred; no third-party scripts.
- The Runway loaded every cut-out eagerly, twice; the Vault prefetched heavily on phones. Both are fixed in their lane.
- Fonts: six `.woff` files (no `.woff2` encoder is available here; proposal).
- Lighthouse could not run against Shopify. Lab numbers on the static preview are not representative.

## What could not be audited

Anything on Shopify itself: real Liquid output, `content_for_header`, section rendering, cart Ajax 422 bodies, the money format the store uses, metafield definitions, collections, pages, menus, policies, the cookie banner, customer accounts, checkout. Also: screen-reader speech (structure was checked, not heard), real devices, and the real films and photos, whose hosts are blocked in this workspace.
