# Audit — document head, home page, global settings, locales, media (orchestrator's lanes)

Files: `layout/theme.liquid`, `snippets/dp-meta-tags.liquid`, `sections/dp-home-*.liquid`, `assets/dp-home.css`, `assets/dp-home.js`, `templates/index.json`, `assets/dp-base.css`, `config/settings_schema.json`, `config/settings_data.json`, `locales/*.json`.

## File inventory

| File | Status | Reason |
|---|---|---|
| `layout/theme.liquid` | Sound | Conventions as the brief describes. Only additions needed (new strings, share image). |
| `snippets/dp-meta-tags.liquid` | Needs completion | See HD-1 … HD-5. |
| `sections/dp-home-hero.liquid` | Needs completion | Film downloads even when it will never be shown (HM-1); English link target (HM-2). |
| `sections/dp-home-highlights.liquid` | Sound | |
| `sections/dp-home-collections.liquid` | Sound | |
| `sections/dp-home-contact.liquid` | Needs completion | Shares its success state with the footer newsletter (HM-4). |
| `assets/dp-home.css` | Needs completion | Text over the film (HM-3). |
| `assets/dp-home.js` | Needs completion | HM-1, HM-5. |
| `templates/index.json` | Needs completion | Films are hot-linked from the Higgsfield CDN (MD-1). |
| `assets/dp-base.css` | Needs completion | No `forced-colors` support (BS-1); `--dp-fg-faint` use on small text to be checked per lane. |
| `config/settings_schema.json` / `settings_data.json` | Needs completion | An invented payment-methods default (ST-1); no share image (HD-2). |
| `locales/ro.default.json`, `locales/en.json` | Needs completion | Keys are in parity (369/366 + plural forms correct). Brand name spelled two ways (LC-1); English mixes "bag" and "cart" (LC-2). |

## Findings

**HD-1 · P2 · `snippets/dp-meta-tags.liquid:98–102`** — `WebSite` structured data carries a `SearchAction`. Google retired the sitelinks search box in 2024; the brief says not to output it. *Read.* Fix: remove `potentialAction`.

**HD-2 · P2 · `snippets/dp-meta-tags.liquid:42–48`** — `og:image` exists only when Shopify supplies `page_image`. The home page, content pages and collections without an image share on social networks with no picture. *Read.* Fix: add a theme setting `share_image` (image picker, "Social sharing image, 1200 × 630") and fall back to it; keep `twitter:card` on `summary_large_image` whenever any image is present.

**HD-3 · P2 · `snippets/dp-meta-tags.liquid:50–51`** — the product price is output as `og:price:amount` with `money_without_currency`. With the store's RON format that prints `4.900,00`, which is not a machine-readable number, and the standard properties for `og:type=product` are `product:price:amount` / `product:price:currency`. *Read.* Fix: output both pairs with a plain decimal (`price | divided_by: 100.0`) for the selected or first available variant.

**HD-4 · P3 · `snippets/dp-meta-tags.liquid:41`** — `og:locale` prints `ro` / `en`; the property expects `language_TERRITORY`. Fix: map `ro → ro_RO`, `en → en_GB`, otherwise replace `-` with `_`.

**HD-5 · P3 · `snippets/dp-meta-tags.liquid:6–20`** — the search page title relies on Shopify's default `page_title`. Fix: build it explicitly from `search.terms` with a translated string so the terms are always present and escaped.

**HM-1 · P1 · `sections/dp-home-hero.liquid:88–100`, `assets/dp-home.js:143–145`** — the hero `<video>` has `src` and `preload="auto"` in the HTML. Every visitor downloads the whole 1080 × 1920, 13-second film at once, including visitors with reduced motion (the script removes the element, but the download has already started), visitors with data-saver on, and visitors without JavaScript (who can never see it scrubbed). On a phone on 4G this is the heaviest request on the page and competes with the first paint. *Read.* Fix: print the address as `data-src` and let `dp-home.js` attach it only when motion is allowed and `navigator.connection.saveData` is not set; the poster / generated texture stays as the still in every other case. The scroll-scrub concept is unchanged.

**HM-2 · P2 · `templates/index.json` (`cta_url: "/#dp-collections"`)** — on the English home page (`/en`) the hero link "Descoperă colecțiile" points at `/`, so it leaves the English site and reloads the Romanian home page instead of scrolling. *Read.* Fix: when `cta_url` is blank the section links to the in-page anchor `#dp-collections`; clear the template value.

**HM-3 · P2 · `assets/dp-home.css:136–146`** — the hero description is 14px at 78% white and the AI-disclosure caption is 10px at 50% white, both directly over the film with no scrim (by design: "no overlay above the film"). Over the bright teal frames of the current film this falls below 4.5:1. *Rendered (live preview).* Fix (accessibility, pixels change slightly): description to full white with a tighter two-layer text shadow; caption to the 11px label size at 70% white with the same shadow. No overlay is added.

**HM-4 · P3 · `sections/dp-home-contact.liquid:26`, footer newsletter** — both are `{% form 'customer' %}`. After either one is submitted Shopify marks every customer form on the page as posted, so both show the success (or error) message. *Read; confirmed by the earlier Shopify review.* Fix: Shopify returns to `…#<form id>`; a small script shows the state only inside the form the hash names. Without JavaScript both still show it (harmless).

**HM-5 · P3 · `assets/dp-home.js:284–288`** — the animation loop reads layout and runs every frame for the whole visit, also when the page is not being scrolled and the film is fully blurred out. Fix: skip the frame when the scroll position has not changed and the film has caught up.

**BS-1 · P2 · `assets/dp-base.css`** — no `@media (forced-colors: active)` rules anywhere in the theme. In Windows high-contrast mode the custom checkbox tick (drawn with borders coloured by a token) and the glass panels lose their edges. Fix: a small forced-colors block in `dp-base.css` (system colours for the tick, visible borders on glass, buttons and inputs).

**ST-1 · P1 (truthfulness) · `config/settings_schema.json` + `settings_data.json` (`payment_note`)** — the default "Card, Apple Pay, Google Pay, ramburs" is printed in the footer and cart. Payments are not set up yet; these methods are invented. Brief 3.4 / 4.3. Fix: no default, stored value emptied, elements hide when empty; founder input.

**ST-2 · P3 · `delivery_promise` default "Livrare în România prin curier"** — a statement about how the store delivers. It names no price or time, and matches the founder's stated first market, so it stays; listed for the founder to confirm.

**LC-1 · P2 · brand name** — customer-facing strings write the brand both "don piton" (26 places) and "Don Piton" (13 places: the newsletter consent sentence in both locales, section defaults on the home page, footer, password page and Runway, two theme-setting labels). The brand writes itself in lowercase. Fix: lowercase in every customer-facing string; editor-only labels may keep either.

**LC-2 · P3 · English** — "Added to your bag", "Bag, items: …" but "Add to cart". Fix: one word throughout ("cart", matching the button).

**LC-3 · P3 · `header.cart.label`** — "Coș, articole: {{ items }}" avoids plural forms. The brief asks for "Coș, 2 produse" with Romanian plurals. Fix with a pluralised key.

**MD-1 · P1 · `templates/index.json`** — the home film and the three tile films are loaded from the founder's Higgsfield media CDN (`d8j0ntlcm91z4.cloudfront.net`). That host is not under the store's control: a link can expire or be rate-limited, and it is a third-party request. They must be re-hosted on Shopify Files. Blocked until the store is reachable; founder input + first task after unlock.

**MD-2 · P2 · media format** — every film in the library is portrait 9:16. On a desktop the home film is cropped to a narrow horizontal band of the frame. A landscape master would serve desktops better. Proposal only (needs Higgsfield credits and the founder's yes).

## Verified sound

- `window.DonPitonConfig` exposes locale-aware routes, money format, currencies, cart type, motion flags and translated strings; every string key it references exists in both locale files (*static checker*).
- Title, description (never empty: three-step fallback), canonical, `og:site_name/url/title/type/description`, Organization JSON-LD with `sameAs` from the social settings (*read; rendered head inspected*).
- No second `hreflang` set is printed by the theme; Shopify's own comes with `content_for_header` (*read*).
- Home hero: single `<h1>`, screen-reader text separate from the scrambling glyphs, reduced-motion path shows the final text and a still, `noscript` styles reveal the content, theme-editor load/unload handled, video error falls back to the still (*read; rendered at phone and desktop widths*).
- Home newsletter: `{% form 'customer' %}`, `contact[tags]=newsletter`, consent checkbox not pre-ticked and required, privacy-policy link, success and error states (*read*).
- Locale files: same keys in both languages, Romanian plurals have one/few/other, interpolation variables match, no cedilla letters (*static checker*).
- `settings_data.json` holds no company data and no value without a matching setting (*static checker*).

## Could not verify

- Anything on Shopify itself (the store refuses API access): `content_for_header` output, real `page_title` on search, hreflang, the cookie banner, the money format the store really uses.
- Scroll-scrub smoothness on a mid-range Android phone (no device; the film is a third-party-hosted portrait MP4 that was not re-encoded for scrubbing).

## Legal sources checked (30 Nov 2026)

- Withdrawal function: Directive (EU) 2023/2673 (Art. 11a of Directive 2011/83/EU), transposed by OUG 18/2026 amending OUG 34/2014, applicable from 19 June 2026; label wording „retrageți-vă din contract aici"; fines 5,000–15,000 lei. Sources: avocatnet.ro act page for OUG 18/2026 (https://www.avocatnet.ro/act-normativ-ORDONAN%C8%9A%C4%82-DE-URGEN%C8%9A%C4%82-nr-18-2026_12285.html), puterea.ro summary, ECC Finland note on the EU rule. The text on legislatie.just.ro was not opened in this session — the founder's lawyer should confirm the exact button wording.
- ANPC SAL: Ordinul președintelui ANPC nr. 270/2026 amends Ordinul 449/2022; the SOL/ODR reference is gone; pictogram 250 × 50 px linked to reclamatiisal.anpc.ro; pictogram downloadable from anpc.ro. Sources: financialintelligence.ro and informat.ro reports of the ANPC communiqué. The 2022 order placed the pictogram on the home page; the footer (present on every page including the home page) satisfies that.
- Harmonised legal-guarantee notice: Commission Implementing Regulation (EU) 2025/1960 (https://eur-lex.europa.eu/eli/reg_impl/2025/1960/oj), applicable from 27 September 2026; the notice has a prescribed design (Annex I), so the official graphic is required — a text line is not a substitute. Founder input: upload the Romanian notice image.
