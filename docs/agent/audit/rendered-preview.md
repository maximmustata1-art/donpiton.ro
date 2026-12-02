# Audit — what rendering every template showed

Written by the agent that built the preview renderer (30 Nov 2026). Paths under `/home/claude/` are the build machine's.

## Theme defects found and fixed while rendering (each one breaks on Shopify too)

- `sections/dp-vault.liquid:27` — `paginate.current_size` is not a Shopify property (always nil), so `total_scenes` was nil, `{% if total_scenes > 0 %}` was false and **the whole Vault stage (films, words, intro, counter) never rendered**. Now `collection.products.size` (inside `paginate` that is the number of products on the current page).
- `sections/dp-main-search.liquid:8` — the search page root had class `dp-search`, which is also the header's search overlay (`assets/dp-chrome.css`: `position: fixed; visibility: hidden; opacity: 0`), so **the whole search results page was invisible**. Renamed the page class to `dp-searchpage` (no CSS or JS targeted the old block class on the page).
- `assets/dp-collection.css:115–123` — the facet checkbox rules re-styled the global `.dp-check` (base form checkbox from `dp-base.css`) as a 22px/1fr/auto grid with an invisible full-size input. On every page that loads `dp-collection.css` (collections, search, product pages via related products, 404, collection list) **the footer newsletter consent checkbox disappeared and its text wrapped one word per line**. Scoped those rules to `.dp-facet .dp-check`.
- `assets/dp-chrome.css:740, 820, 824` — `.dp-newsletter`, `.dp-password` and `.dp-password__main` are grids with an implicit `auto` column, so the email row's min-content (input + button ≈ 393 px) widened the pre-launch page to ~425 px on a 390 px phone; `overflow: hidden` then **clipped "Intră cu parola", the "Anunță-mă" button, the consent text and the footer**. Added `grid-template-columns: minmax(0, 1fr)` to the three rules.
- `assets/dp-chrome.css:707` — `<dp-cart-page>` is a custom element and therefore `display: inline` by default, so its `padding-top: calc(header + 32px)` and bottom padding had no effect: **the cart page title sat under the fixed header**. Added `display: block` (and an 80 px fallback for `--dp-header-h`).
- `sections/dp-main-404.liquid:9`, `sections/dp-list-collections.liquid:19`, `snippets/dp-product-gallery.liquid:67` — the base utility `.dp-dotgrid` (`dp-base.css:237`) is a decorative overlay (`opacity: .05; pointer-events: none; position: absolute`) but was put on the content wrappers: **the whole 404 page (title, search, links) rendered at 5 % opacity and could not be clicked**, and the collection-list tiles showed their images at 5 % opacity. The dot grid is now a separate empty `aria-hidden` layer inside each wrapper (same look, content untouched).
- `snippets/dp-product-gallery.liquid:13` + `assets/dp-product.css:61` — on desktop the gallery grid is `76px | 1fr` (thumbnails | image), but thumbnails only render with 2+ media, so **a product with a single photo or video showed it squeezed into the 76 px thumbnail column** (e.g. Portofel bifold, the jacket). The gallery gets `dp-gal--single` when it has one slide → one full-width column.
- `snippets/dp-product-filters.liquid:48` + `assets/dp-collection.css:42–44` — the sort wrapper `<span class="dp-select">` reused the base `.dp-select` (a full-width bordered select box from `dp-base.css`), so the sort pill sat inside a second bordered box. Renamed the wrapper to `dp-sortselect`.
- `assets/dp-product.css:121–129` — the PDP quantity rules restyled the global `.dp-qty*` classes the cart drawer also uses (on product pages the drawer stepper got 48 px buttons and space-between gaps), while the drawer's pill border/40 px height leaked onto the PDP quantity row. Scoped the PDP rules to `.dp-pdp` and reset border/height there.
- `sections/dp-vault.liquid:107, 109` — `strip_html | strip_newlines` glued paragraphs/lines together in the Vault intro ("…în patru culori.Materialul…"). Paragraph ends (description) and line breaks (`donpiton.vault_blurb`) now become spaces before stripping.

## Visual & behaviour check (Playwright, Chromium, 1440×900 and 390×844)

32 pages + 2 query variants (`search/?q=geanta`, `collections/vault/?filter…&sort_by=…`) × 2 viewports, each walked top to bottom (scroll reveals, lazy media) then captured as viewport + full page → `/home/claude/donpiton-site-shots/` (146 PNG) with `checks.json`.

After the theme fixes listed above: **0 JS exceptions, 0 failed local requests / 404s, 0 elements overflowing the viewport (also detects overflow clipped by `overflow:hidden`), 0 broken local images, 0 Liquid errors or missing translations in the HTML, 0 empty sections.**
`interact.mjs`: 20/20 pass — PDP add to cart → drawer, drawer +/−, default-variant line, cart page lines + remove, checkout toast, predictive search (accent-insensitive), filter + chip + sort on a collection, withdrawal steps 1→2→3, newsletter toast, runway "add full look", banner dismissal remembered, language switch toast, mobile drawer and menu, no JS errors.

**Sandbox limitation:** the media CDNs (`d2ol7oe51mr4n9` / `d8j0ntlcm91z4.cloudfront.net`) are blocked from the build machine (proxy 403). The screenshots therefore show grey stand-ins for photos and black frames for films; the HTML references the real URLs. Whether those URLs load (and allow hot-linking) from github.io can only be checked on the published site. Image sizes are assumed 1200×1500 (unknown offline).

## Visible problems still open (design judgment or owner data — not changed)

1. **PDP, desktop:** the info column is `position: sticky` with `max-height` and a hidden scrollbar (`assets/dp-product.css:23`). On a 1440×900 screen the Material, Siguranța produsului (GPSR) and Livrare și retur accordions sit below the fold inside that inner scroll area with no visual cue — the honesty-critical "Material" line is easy to miss.
2. **Home tiles / About hero are film-only:** without a poster image a tile is black until the film plays (also with reduced motion, data saver, or if the CDN refuses hot-linking). Add an image in each tile's `image` setting.
3. **Jacket has no photos:** cards, runway rows, cart lines and the "Colecții" tile for Runway (first product) show placeholders; the PDP shows only the film.
4. **Trader identity is empty** in Theme settings: the footer trader line is hidden and the PDP "Siguranța produsului" falls back to a generic sentence. Owner must fill `legal_*`.
5. **Currency display mix:** line prices use `money` ("1.580 lei") but cart/drawer subtotals use `money_with_currency`; with Shopify's RON format that reads "1.580 RON" (preview assumes `{{amount_no_decimals_with_comma_separator}} RON`). Decide one style in Settings → Store currency.
6. **Copy:** `search.results_for` = "{{ count }} rezultate pentru …" is not pluralised — from 20 results Romanian needs "de rezultate" (use one/few/other like `collections.products_count`).
7. `sections/dp-list-collections.liquid:4` reads `section.settings.sort`, which the schema doesn't define (always nil → 'manual'; dead code).
8. **Mobile sticky add-to-cart bar** stays visible after an instant jump back to the top (Home key, anchor): the IntersectionObserver never sees the button intersect. Minor.
9. **Home page has two newsletter forms** (contact section + footer); on Shopify a successful `customer` post shows the success state in both.
10. **Preview banner on phones** wraps to two lines (~20 px) and just touches the top edge of the header pills; it is dismissible and remembered.
11. Withdrawal acknowledgement e-mail still needs Shopify Forms/Flow or an app (agent F's note); the preview shows the on-screen step 3 only.
12. Runway on phones: the jacket row uses Shopify's product placeholder until real photos and model cut-outs exist (expected; section shows its own silhouettes).
13. `robots.txt` is written as asked, but crawlers only read it at the host root (`maximmustata1-art.github.io/robots.txt`); the per-page `noindex,nofollow` meta is what keeps the preview out of search engines.

## Preview-only data (not in the theme files)

- 7 products, 8 collections, 5 pages, journal + 1 article, 4 policies — `tools/render/preview_data.py`. Prices are samples; `donpiton.leather_type` = "Material de confirmat" (round bag: "Piele bovină presată, model struț / croco"); `donpiton.genuine_exotic` false everywhere. The jacket title says "piele de piton" while the material is unconfirmed — owner to confirm.
- Injected at render time only: 6 runway looks (products + pins), About hero = boutique film, About media block = campaign photo, 404/search links to runway/vault, 404 picks = LZRD Collection, empty-cart buttons → runway/vault, shop e-mail `contact@donpiton.ro` (sample, not confirmed).
- Video posters: Shopify generates a frame for every uploaded video; the preview uses a plain dark frame.
- Policy pages carry a placeholder text; the drafts in `_notes/legal` contain internal notes and are not published.

## What the preview shim does (`preview/preview-shim.js`)

localStorage cart answering `/cart.js`, `/cart/add.js`, `/cart/change.js`, `/cart/update.js`, `/cart/clear.js`; Section Rendering API for `?sections=dp-cart-drawer` and the cart page `?section_id=` (built from templates the build pre-renders with token values); `/recommendations/products` (pre-rendered per product); `/search/suggest.json`; collection/search filtering + sorting + chips client-side (also when a filtered URL is opened directly, since static hosting ignores the query); other searches than "piele" re-filtered client-side; POST forms stopped with the toast "Previzualizare — nimic nu se trimite" (the withdrawal form still walks 1 → 2 → 3, step 3 is the server-rendered "posted" state); dismissible banner. Not emulated: English pages, `?page=2` pagination (no collection is long enough), customer accounts, checkout.
