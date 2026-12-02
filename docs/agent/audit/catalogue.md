# Audit — lane `catalogue`

Collection page, collections list, search page, 404, product card and price snippet.
Auditor: catalogue lane, 30 Nov 2026. Read-only. Rendered checks ran against `/home/claude/donpiton-site` on port 8812 in Chrome (Playwright), at 1280 px, 375 px and 320 px, with JavaScript off, and with `reduced_motion="reduce"`. Test scripts: `/tmp/catalogue/t1.py`–`t3.py`.

## 1. File inventory

| File | Status | Reason |
|---|---|---|
| `sections/dp-main-collection.liquid` | Needs completion | Sort select gets no selected value (CAT-03), no collection image in header (CAT-09), empty collection has no way forward (CAT-12), cards use `h3` under `h1` (CAT-21). |
| `sections/dp-list-collections.liquid` | Needs completion | Dead `section.settings.sort` assignment (CAT-14), Shopify placeholder illustration shown to customers (CAT-19). |
| `sections/dp-main-search.liquid` | Needs completion | Live region announces a bare number (CAT-05), wrong Romanian plural for 20+ results (CAT-16), empty state has no home link (CAT-12), relies on a `search.url` property Shopify does not have (CAT-15). |
| `sections/dp-main-404.liquid` | Needs completion | Page is 31 px wider than a 320 px screen and the right side is clipped (CAT-08), nav landmark is named "404" (CAT-17), default picks heading claims popularity (CAT-18). |
| `snippets/dp-product-card.liquid` | Sound | One link per card, alt falls back to the title, the badge and material line come only from data. Minor items: CAT-19, CAT-21, CAT-22. |
| `snippets/dp-price.liquid` | Needs completion | The Omnibus logic shows a struck-through compare-at price that is not the 30-day lowest price (CAT-01), and mixes prices from different variants (CAT-02). No unit price (CAT-13). "TVA inclus" is always shown (CAT-13). |
| `snippets/dp-product-filters.liquid` | Broken (no-JS) / Needs completion | Filtering and sorting do not work without JavaScript (CAT-04). Sort has no selected default (CAT-03). Price inputs reject decimals (CAT-11). |
| `snippets/dp-product-pagination.liquid` | Sound | — |
| `assets/dp-collection.css` | Needs completion | Sort control overflows at 320 px (CAT-08), dead `.dp-select` rules, no `forced-colors` or `backdrop-filter` fallback (CAT-20). |
| `assets/dp-collection.js` | Needs completion | Focus is lost after every update (CAT-05), the count is never announced (CAT-05), no aborting of stale requests and no timeout (CAT-06), `popstate` listeners pile up and are never removed (CAT-07). |
| `templates/collection.json` | Sound | — |
| `templates/list-collections.json` | Sound | — |
| `templates/search.json` | Sound | — |
| `templates/404.json` | Sound | Empty `settings` falls back to the collections URL for Runway and Vault links. That is acceptable, and the founder should set the real links (founder input). |

## 2. Findings

### CAT-01 · P1 · `snippets/dp-price.liquid:33-41, 58-68` — the reduction is shown against the compare-at price, not against the 30-day lowest price
**What happens today.** A reduction shows when `compare_at_price > price` and `donpiton.lowest_price_30d` is not blank. The snippet then strikes through **the compare-at price** and prints the 30-day lowest price below it as an information line. If the metafield is empty, the card shows only the current price, with no struck price and no badge. That part is correct.
**The problem.** The CJEU ruling in C-330/23 *Aldi Süd* (26 Sept 2024) says an announced reduction must be calculated from the prior price, which is the lowest price in the last 30 days. Showing that lowest price only as information next to a higher struck-through price is the exact practice the Court rejected.
**Failure scenario.** The founder sets compare-at 1.500 lei, price 1.000 lei, and a 30-day lowest of 1.200 lei. Card, search result and product page all show "~~1.500 lei~~ 1.000 lei · Cel mai mic preț din ultimele 30 de zile: 1.200 lei". The reduction a customer sees is 33 %; the lawful reference gives 17 %. Second case: the 30-day lowest is 1.000 lei, the same as today's price, so there is no real reduction. The snippet still strikes through 1.500 lei.
**Where it applies.** Every price in this lane goes through this snippet: collection cards, search results, the 404 picks and related products. The product page and the Vault use it too. Cart, predictive search and the home page do not render a compare-at price at all (grep found `compare_at_price` only in `dp-price.liquid`), so they are already safe. There is no percentage badge and no "sale" label anywhere in the theme. The only card badge is `donpiton.edition` (see CAT-18 for truthfulness).
**Verified:** read; docs: <https://curia.europa.eu/jcms/upload/docs/application/pdf/2024-09/cp240152en.pdf>. Rated P1 rather than P0 because nothing is wrong until the founder sets a compare-at price. It becomes P0 the day one is set.
**Fix.** Show a reduction only when `dp_lowest > dp_price`. Strike through `dp_lowest`, not `dp_compare`, and keep the existing Omnibus line as the label for it. Ignore `compare_at_price` for display, or require it to equal `dp_lowest`. Keep the existing classes `dp-price__compare` and `dp-price__omnibus`. Update the comment in the snippet header. This goes beyond the brief's literal "together" wording, so the orchestrator should confirm it.

### CAT-02 · P2 · `snippets/dp-price.liquid:23-24, 29-31` — without a `variant`, the compare-at and current prices can come from different variants
On cards no `variant` is passed. `product.price` is the lowest variant price and `product.compare_at_price` is the lowest compare-at price across all variants.
**Failure scenario.** Variant A costs 1.000 lei with compare-at 1.200 lei. Variant B costs 800 lei with no compare-at. The card shows "de la 800 lei ~~1.200 lei~~": an 800 lei price struck against a 1.200 lei reference that never applied to it.
The metafield is stored per product, so a multi-price product has one "30-day lowest" for every variant. The product page shows the same lowest price whichever variant is selected (`dp-main-product.liquid:71` passes `variant: current_variant`).
**Verified:** read; docs: <https://shopify.dev/docs/api/liquid/objects/product>.
**Fix.** When `dp_from` is true (prices vary and no variant was passed), never show a reduction, only "de la …". Founder input: list products whose variants have different prices, because their `lowest_price_30d` cannot be correct for every variant (brief 8.16).

### CAT-03 · P2 · `sections/dp-main-collection.liquid:35`, `snippets/dp-product-filters.liquid:51` — the sort select shows the wrong value, and applying a filter silently changes the sort order
`collection.sort_by` is `nil` when there is no `sort_by` parameter (docs), and the snippet never uses its `default_sort` parameter. So no `<option>` is `selected`, and the browser shows the first option ("Recomandate"/`manual`).
**Failure scenario, rendered.** A customer opens a collection whose admin sort is "Newest". The control says "Recomandate". They tick "Albastru" and press "Vezi rezultatele". The URL becomes `?sort_by=manual&filter.v.option.culoare=Albastru`, so the order silently changes from newest to manual. Also, choosing "Recomandate" from that state fires no `change` event, so it cannot be selected.
**Verified:** rendered (URL above); docs: <https://shopify.dev/docs/api/liquid/objects/collection> ("If there's no sort_by URL parameter, then the value is nil"). Search is not affected, because `search.sort_by` returns the default.
**Fix.** In the snippet: `assign current_sort = sort_by | default: default_sort`, and compare against `current_sort`.

### CAT-04 · P2 · `snippets/dp-product-filters.liquid:39-55, 82-153` — no-JavaScript filtering and sorting do not work
The filter form lives inside a closed `<dialog>`, which only JavaScript can open. The sort `<select>` is attached to that form through `form=`, and nothing submits it. When a collection has no Search & Discovery filters, the form is not rendered at all, so the select points to a missing form.
**Rendered with `java_script_enabled=False`:** clicking "Filtrează" does nothing (`dialog.open === false`). Changing the sort leaves the URL unchanged. There is no submit button outside the dialog. Brief 8.5 requires a plain GET form.
**Fix (existing hook: `html.no-js` in `layout/theme.liquid:16`, which `dp-global.js:370` removes).**
- Always render `<form id="{{ form_id }}" method="get" action="…">` with the hidden `q`/`options[prefix]` inputs. When `has_filters` is false, render it empty.
- Add `<noscript><button type="submit" form="{{ form_id }}" class="dp-pill">{{ 'collections.apply' | t }}</button></noscript>` next to the sort. The key `collections.apply` ("Aplică"/"Apply") exists and is unused.
- In `dp-collection.css`: `.no-js .dp-fsheet { display:block; position:static; width:auto; height:auto; } .no-js .dp-fsheet__panel { position:static; transform:none; width:auto; } .no-js [data-dp-fsheet-open], .no-js .dp-fsheet__close { display:none; }`. This shows the facets inline, without the sheet.

### CAT-05 · P2 · `assets/dp-collection.js:27, 31-33`; `sections/dp-main-collection.liquid:44-46`; `sections/dp-main-search.liquid:46` — focus is lost and the new count is never announced
`body.replaceChildren(...)` replaces everything in `[data-dp-col-body]`, including the live region and whichever control the customer used.
**Rendered:** after applying a filter, after changing the sort, and after clicking a chip, `document.activeElement` is `BODY`. The original `role="status"` node is disconnected and never changed. A newly inserted live region is not announced by screen readers. So keyboard users start again from the top of the page, and screen-reader users hear nothing.
On search, the live text is just "3", with no words.
**Fix.**
- Move the `.dp-col__live` element out of `[data-dp-col-body]` (directly under the section root) and set its `textContent` from the fresh document after the swap. On search, use the same text as `[data-dp-count]` (the translated summary).
- After the swap, move focus: to the new filter button (`[data-dp-fsheet-open]`) after a sheet submit or chip click, to the sort select after a sort change, and to the grid (with `tabindex="-1"` on `[data-dp-grid]`) after a page change.
- Add `aria-busy="true"` on the root while loading.

### CAT-06 · P3 · `assets/dp-collection.js:15-38` — stale responses can win, and a hung request leaves the grid dimmed and unclickable
There is no `AbortController`. Two quick chip clicks can resolve out of order, and the older response then overwrites the newer state while the URL shows the newer one. There is also no timeout. `.is-loading .dp-col__body { pointer-events:none; opacity:.45 }` stays on until the fetch settles, which on a stalled mobile connection may be never.
**Verified:** read.
**Fix.** Keep one controller per root: abort the previous one in `load()` and add an 8–10 s timeout through the same controller. Ignore `AbortError`. Fall back to `location.href = url` for other errors, which already happens. If `dp-global.js` gains the shared fetch helper the brief asks for (8.12), use it here.

### CAT-07 · P3 · `assets/dp-collection.js:83, 95` — `popstate` listeners pile up and there is no teardown
Each `init(root)` adds a `window` `popstate` listener and never removes it. There is no `shopify:section:unload` handler. After N re-renders in the theme editor, one Back press fires N section fetches, N−1 of them for detached roots. `popstate` also fires for in-page hash navigation (for example the skip link), which triggers a useless re-fetch.
**Fix.**
- Store the handler on the root and remove it on `shopify:section:unload` (match `event.target` to the section wrapper).
- In the handler, return early unless `history.state?.dpFilter` is set, or unless the path and query differ from what was last rendered.

### CAT-08 · P2 · `assets/dp-collection.css:146, 41-44` — horizontal overflow at 320 px (404 page, sort control)
**Rendered at 320 px:**
- `404.html` lays out 351 px wide. Every child of `.dp-404__hero` is 335 px inside a 288 px container. `body { overflow-x: clip }` hides the scrollbar, so the right edge of the title, body text, search field and button is cut off. Cause: `.dp-404__hero` is `display:grid` with an implicit `auto` column, and the search `<input>`'s intrinsic width sets the column's minimum.
- Collection and search pages: `.dp-tools__sort` ends at 331 px, so the right edge and arrow of the sort pill are clipped (screenshot `/tmp/catalogue/col320.png`).
At 375 px both are fine.
**Fix.**
- `.dp-404__hero { grid-template-columns: minmax(0, 1fr); }`.
- `.dp-tools__sort { flex-wrap: wrap; min-width: 0; max-width: 100%; } .dp-sortselect, .dp-sortselect select { max-width: 100%; }`.

### CAT-09 · P2 · `sections/dp-main-collection.liquid:13-26` — the collection image is never shown
Brief 8.5 asks for "the image when present". `collection.image` is not read anywhere in the section.
**Fix.** Render `collection.image` in the header when it is set and `show_header` is on. Use `image_url`/`image_tag` with `widths`, `sizes: '100vw'`, `loading: 'eager'`, `fetchpriority: 'high'`, and `alt` defaulting to `collection.title`. Reuse the `.dp-lc__media` look (`--c-media` background, `aspect-ratio: 16/9`, as in the one-column list layout). Add a `show_image` checkbox, default on. The placement needs the design-lock owner's agreement.

### CAT-10 · P3 · `snippets/dp-product-filters.liquid:77, 149` — "Clear all" also drops the sort
`href="{{ results.url }}"` resets the customer's chosen sort. Shopify's reference implementation keeps it: `{{ collection.url }}?sort_by={{ collection.sort_by }}`.
**Fix.** Append `sort_by` when `sort_by != blank` (for search, alongside `q`).

### CAT-11 · P3 · `snippets/dp-product-filters.liquid:101-124` — price inputs: the RON fix is valid, but decimals are rejected and the minimum is rounded down
The fix produces valid numbers. Rendered: `max="6900"`, `placeholder="6900"`, chip and hint "6.900 lei". The values are whole major units (`range_max` 690000 cents → `690000 / 100.0 | ceil` = 6900), which is what `filter.v.price.gte/lte` expects. Docs confirm that `min_value.value`/`max_value.value`/`range_max` are in cents and the URL is in major units.
Two remaining issues:
- With `step="1"` and `inputmode="numeric"`, typing 1500.5 fails validation (rendered: `checkValidity() === false`), so the browser blocks submission with a native bubble. The Appendix A case "price range with decimals in RON" is therefore not possible.
- `pr_from` uses integer `divided_by: 100`, so a URL `gte=1500.5` re-renders as 1500. That silently widens the filter on the next submit.
**Fix.** `step="0.01"`, `inputmode="decimal"`. Use `pr_from = f.min_value.value | divided_by: 100.0` and print it without a trailing `.0` (for example `| round: 2`). Keep the `ceil` for `max`.

### CAT-12 · P3 · `sections/dp-main-collection.liquid:66-68`; `sections/dp-main-search.liquid:75-78`; `sections/dp-list-collections.liquid:40` — empty states without a way forward
- An empty collection (no filters) shows text only.
- Search with no results has Runway and Vault links but no home link (brief 8.4 asks for all three).
- The empty collections list has text only.
**Fix.** Reuse `.dp-empty__links` with `<a class="dp-btn dp-btn--ghost" href="{{ routes.collections_url }}">{{ 'notfound.link_collections' | t }}</a>` and `{{ 'notfound.home' | t }}` → `routes.root_url`. These keys already exist. Alternatively add generic keys:
- `general.empty.all_collections`: ro „Toate colecțiile”, en "All collections"
- `general.empty.home`: ro „Înapoi acasă”, en "Back home"

### CAT-13 · P3 · `snippets/dp-price.liquid:62-64` — no unit price; "TVA inclus" is not tied to the tax setting
- The unit price is never rendered (brief 8.5). This matters little for leather goods, but the brief lists it. **Fix:** with `assign uv = variant | default: product.selected_or_first_available_variant`, add `{% if uv.unit_price_measurement %}<span class="dp-price__unit">{{ uv.unit_price | money | unit_price_with_measurement: uv.unit_price_measurement }}</span>{% endif %}`, styled like `.dp-price__omnibus` (docs: <https://shopify.dev/docs/storefronts/themes/pricing-payments/unit-pricing>).
- Brief 9.4 says not to hard-code "TVA inclus" if the tax settings say otherwise. **Fix:** wrap it in `{% if cart.taxes_included %}`. Founder input: confirm "All prices include tax" is on in Settings → Taxes.

### CAT-14 · P3 · `sections/dp-list-collections.liquid:4` — `section.settings.sort` is not in the schema
The value is assigned and never used. Adding a sort setting would be a new feature, and `| sort` after `{% paginate collections by 12 %}` would only sort within each page, which is wrong. **Decision:** delete line 4. Behaviour does not change, and the static checker warning goes away.

### CAT-15 · P3 · `snippets/dp-product-filters.liquid:77, 84, 149` with `sections/dp-main-search.liquid:35` — `search.url` does not exist on Shopify
The `search` object has no `url` property (docs: <https://shopify.dev/docs/api/liquid/objects/search>). The preview renderer invents one (`tools/render/shopify.py:2231`), which hides the problem.
On Shopify, `action=""` and `href="?q=…"` are relative to the current page. They work today because the page is `/search` (and `formUrl` falls back to `location.pathname`), but they break if the snippet is reused elsewhere.
**Fix.** Pass `url: routes.search_url` (search) and `url: collection.url` (collection) as a parameter, and use that instead of `results.url`.

### CAT-16 · P3 · `locales/ro.default.json` `search.results_for` — wrong Romanian plural for 20 or more results
"20 rezultate pentru …" should be "20 de rezultate pentru …". The key is a plain string, and `results_one`/`results_zero` are handled by hand in Liquid.
**Fix.** Turn `search.results_for` into a plural hash and render it with `count:`:
- ro: `one` „{{ count }} rezultat pentru „{{ terms }}””, `few` „{{ count }} rezultate pentru „{{ terms }}””, `other` „{{ count }} de rezultate pentru „{{ terms }}””
- en: `one` "{{ count }} result for “{{ terms }}”", `other` "{{ count }} results for “{{ terms }}”"
Keep `results_zero`. `results_one` can then be removed.

### CAT-17 · P3 · `sections/dp-main-404.liquid:21` — the nav landmark is named "404"
`aria-label="{{ 'notfound.eyebrow' | t }}"` makes the landmark announce as "404 navigation".
New key `notfound.links_label`: ro „Puncte de plecare”, en "Starting points".

### CAT-18 · P3 (truthfulness, founder decision) · `locales/*` `notfound.bestsellers` — the default heading claims popularity
The 404 picks heading defaults to „Cele mai căutate piese” ("Most wanted pieces"). The products are simply the first four of a collection the founder picks; no sales or search data backs the claim (brief 3.4: no invented social proof). The heading can be overridden in the editor.
**Suggestion, for the founder to confirm because it is existing copy:** ro „Piese de descoperit”, en "Pieces to discover".
The card badge `donpiton.edition` is sound: it prints only the metafield value and hides when the value is empty.

### CAT-19 · P3 · `snippets/dp-product-card.liquid:68`; `sections/dp-list-collections.liquid:25` — Shopify's sample illustration is shown to customers
A real product without images, or a collection without an image or products, renders `placeholder_svg_tag` (Shopify's generic line drawing of a product or collection). Customers see a drawing of an item that is not the product.
**Fix.** For real products and collections, render the empty frame only: `.dp-pcard__media` and `.dp-lc__media` already have the `#0b0b0b`/`--c-media` background. Keep the SVG for the editor placeholder card (`product == blank`).

### CAT-20 · P3 · `assets/dp-collection.css:45-46, 85, 94` — CSS completeness
- `.dp-select select:hover` and `.dp-select select option` are dead selectors (the class is `.dp-sortselect`). The sort control therefore has no hover state. Rename them.
- No `forced-colors` rules. `.dp-pager__num.is-current` and the checked `.dp-check__box` rely on `background`, which Windows high contrast removes. Add `@media (forced-colors: active) { .dp-pager__num.is-current { outline: 2px solid CanvasText; } .dp-facet .dp-check input:checked ~ .dp-check__box { background: Highlight; } }`.
- `.dp-fsheet__panel` has `backdrop-filter` without an `@supports not (backdrop-filter: blur(1px))` fallback. The `.86` alpha is nearly opaque, but the brief asks for the fallback: `{ background: #0c0c0c }` (light scheme `#fff`).

### CAT-21 · P3 · `sections/dp-main-collection.liquid:52`, `sections/dp-main-search.liquid:53` — heading order h1 → h3
On the collection and search pages, the card titles are `h3` directly under the page `h1` (the only `h2` is inside the closed filter dialog). **Fix:** pass `heading_tag: 'h2'` from these two sections. The card already supports it.

### CAT-22 · P3 · `snippets/dp-product-card.liquid:43`; callers — duplicate IDs and oversized `sizes`
- Callers other than the Vault pass no `section_id`, so ids are `DpCard-card-<product id>`. These collide if the same product is rendered twice on one page. Pass `section_id: section.id` from collection, search, 404 and related products.
- On the 404 page, `sizes: '(min-width: 1100px) 22vw, 50vw'`, but `.dp-grid--4` is already four columns from 750 px. Use `'(min-width: 750px) 22vw, 50vw'`.
- The collection's 4-column setting still uses `28vw`. Derive `sizes` from `cols`.

### CAT-23 · P3 · `assets/dp-global.js:152-245` (owned by orchestrator) — 404 scramble and assistive technology
Under reduced motion the 404 title stays the real text. Rendered with `reduced_motion="reduce"`: the text stayed "404 — piesa aceasta nu există" across six samples. The `motion_scramble` setting off is honoured through `config.scramble` (`theme.liquid:53` → `motionOff()`).
With motion on, the `h1` text is replaced by NBSPs and random glyphs for 1.1 s. A screen reader that reads the heading during that time hears glyph noise.
**Fix.** In `scramble()`, for mode `in`/`out`, set `el.setAttribute('aria-label', finalText)` before animating, and remove it in `finish()`.

## 3. Verified sound

- **Filter object usage**, by read and docs (<https://shopify.dev/docs/api/liquid/objects/filter>, `/filter_value`):
  - List and boolean filters render `values` with `param_name`, `value | escape`, `active` and `count`.
  - Zero-count values that are not active are `disabled` with `.is-disabled` (rendered: "Stoc epuizat 0" disabled).
  - The price range uses `min_value/max_value.param_name`, and its active state is `value != nil`.
  - Chips use `url_to_remove` (per value, per price filter) and include a "clear all" chip.
  - The active count badge sums active values.
- **Price chip and hint** go through `money`, never a hard-coded "lei" (rendered "6.900 lei").
- **JS filter flow** (rendered): the sheet opens with `showModal` and scroll lock; submit closes the sheet and fetches `?section_id=`. The grid, filters, chips and header count are replaced (rendered 7 → 3 items, header "3 piese"). The URL is pushed without `section_id`. Back (`popstate`) restores the unfiltered grid (7 items, no chips). The scroll lock is released afterwards (`dp-scroll-locked` removed, page scrolls). Escape closes the sheet and returns focus to the "Filtrează" button. Sort without a filter form builds the URL and drops `page`.
- **Error fallback**: any fetch failure or a missing body navigates to the clean URL (read).
- **Init is idempotent** per root (`__dpInit`) and the script guards against double loading (read).
- **Pagination**: `paginate.parts` with `is_link`, `aria-current="page"`, `rel=prev/next`, and translated labels. Shopify's paginate URLs keep the filter parameters. AJAX paging scrolls back to the section, with no smooth scroll under reduced motion.
- **Collection empty states**: "no matches for these filters" (with clear link) and "empty collection" are told apart correctly, including price-range activity (read).
- **Search**:
  - The form is pre-filled with `search.terms | escape` (rendered `value="piele"`).
  - The summary handles 0 and 1 results.
  - Results are rendered by `object_type`: products with the card, articles and pages as text results with type labels and article excerpts (rendered: one product card and one article result).
  - `search.performed` false shows the start prompt; results paginate.
  - Filters and sort come from `search.filters` / `search.sort_options`, and `search.sort_by` returns the default, so sort selection is correct on search.
  - Hidden `q` and `options[prefix]` keep the query when filtering. The `t` filter escapes `terms` in non-`_html` keys.
- **Product card**:
  - `image_url` + `image_tag` with real `widths`, caller `sizes`, `loading=lazy` by default (eager plus `fetchpriority=high` only when `lazy: false`). `image_tag` emits width and height.
  - `alt` falls back to the product title; the hover image has `alt=""`.
  - Sold out adds `is-soldout` plus the "Epuizat" label.
  - The price range shows "de la …" through the `from_html` key.
  - No description is needed.
  - The card is one link target (stretched `::after` link with `:focus-visible` outline, no nested controls).
  - The material line shows only `donpiton.leather_type` (the same source as the product page). No "genuine" claim on cards.
  - The edition badge shows only when `donpiton.edition` is set.
- **Callers of `dp-product-card` / `dp-price`**: collection, search, 404, related products and Vault (card); product page and Vault (price). All pass valid parameters; unknown parameters are ignored.
  - The Vault price call passes `variant: product.selected_or_first_available_variant`, so the Vault never shows "de la …" for multi-price products. That belongs to the Vault auditor.
  - Cart, home and predictive search do not use these snippets and do not render compare-at prices.
- **`donpiton.lowest_price_30d` type**: the code expects a **money** metafield. `.value` of a money metafield returns cents, so `| money` is correct (docs: <https://shopify.dev/docs/api/liquid/objects/money>). A `number_integer` holding cents would also work. A `number_decimal` in lei (for example 1299.00) would print as 12,99 lei, so the definition must be `money` (founder input / 8.16).
- **Money**: every price in the lane goes through `money` filters. `dp-collection.js` never formats money.
- **404**:
  - Search form with a label; links to home, Runway, Vault and all collections. The links fall back to `routes.collections_url` when settings are empty.
  - Picks render only when a collection is chosen.
  - Reduced motion keeps the title static (rendered).
- **Contrast**: muted text `rgba(255,255,255,.66)` on `#050505` ≈ 8.9:1, and light `#66625c` on `#fff` ≈ 6:1. Tap targets: chips and pager 44 px, pills, sort and close 48 px.
- **Reduced motion**: the grid rise animation, sheet transitions and tile zoom are disabled (CSS).
- **SEO**: one `h1` per page (the search `h1` is visually hidden). Collection pages show no breadcrumbs, so no `BreadcrumbList` is required by brief 8.17. The only `BreadcrumbList` is the product page's.
- **Templates**: all four JSON templates are valid and reference existing sections.

## 4. Could not verify

- Real Shopify behaviour: the store is unreachable. Section Rendering responses, real Search & Discovery filters (boolean and metafield filters, swatches), the `few` plural category on Shopify for `ro`, and the store's actual `shop.money_format` were all simulated by the preview renderer and shim. The price-filter values were checked against the docs only.
- Screen-reader output (no AT in the sandbox). The live-region and focus findings are based on DOM evidence.
- Which products have compare-at prices, varying variant prices, or the `lowest_price_30d` / `edition` metafields set, and what metafield type was defined: all need the Shopify admin.
- Theme-editor events (`shopify:section:load/unload`): read only.

## 5. Proposals

- Let the founder choose a "neutral frame" mark (for example the `dp` monogram at low opacity) for products without photos, instead of an empty frame (CAT-19). This is a design choice.

## Build phase — what was done

### Status per finding
- **CAT-01 fixed.** A reduction now appears only when `donpiton.lowest_price_30d` is higher than the current price. The struck-through reference is that 30-day lowest price, labelled by the existing line „Cel mai mic preț din ultimele 30 de zile: …”. `compare_at_price` is no longer displayed. The snippet header explains why (EU Court of Justice, C-330/23). The parameters (`product`, `variant`, `class`, `hide_vat`) are unchanged.
- **CAT-02 fixed.** No reduction is shown on any product whose variants have different prices, so never next to a „de la …” price.
- **Founder direction 3 (any currency).** Every amount goes through `money` filters. A reduction is announced only when the customer sees the store's own currency (`cart.currency.iso_code == shop.currency`). The 30-day lowest price was recorded in that currency, and a converted figure would not be a price actually charged in the customer's market. In other currencies the current price shows on its own. No JavaScript in this lane formats money.
- **CAT-03 fixed.** The sort control selects `sort_by | default: default_sort`. Applying a filter no longer adds `sort_by`; when the chosen order is the store default, it is dropped from the URL.
- **CAT-04 fixed.** Without JavaScript the filters appear inline, the filter button is hidden, and an "Aplică / Apply" button next to the sort submits the plain GET form. A small form is always rendered for the sort control, including on listings without filters.
- **CAT-05 fixed.** The live region now sits outside the replaced body and announces the translated count; on search it announces the full summary. Focus moves to the filter button after filter or chip changes, to the sort control after a sort change, and to the results after a page change. `aria-busy` is set while loading.
- **CAT-06 fixed.** A new request aborts the previous one, and each request has a 10 s timeout. On timeout or error the page falls back to normal navigation.
- **CAT-07 fixed.** The `popstate` handler ignores hash-only changes and is removed on `shopify:section:unload`, which also aborts any pending request and closes the sheet.
- **CAT-08 fixed.** No overflow at 320, 390 or 1440 px on the collection, search, 404, collections list, Runway and Vault pages.
- **CAT-09 fixed.** The collection image appears under the title (16:9, `.dp-lc__media` look, eager, `fetchpriority="high"`, alt falls back to the title), controlled by a `show_image` checkbox, default on.
- **CAT-10 fixed.** "Clear all" keeps the search terms and an explicitly chosen sort.
- **CAT-11 fixed.** Price fields accept bani (`step="0.01"`, decimal keypad), and a minimum with decimals is no longer rounded down.
- **CAT-12 fixed.** Empty collection: links to all collections and home. No search results: Runway, Vault and home. Empty collections list: home.
- **CAT-13 fixed.** Unit price is shown when the variant has a unit price measurement. The VAT note appears only when `cart.taxes_included` is true.
- **CAT-14 fixed.** The dead `sort` assignment is removed.
- **CAT-15 fixed.** The base URL is passed in explicitly (`routes.search_url` / `collection.url`).
- **CAT-16 / CAT-17 / CAT-18 fixed.** The Liquid now uses the plural `search.results_for`, `notfound.links_label` and the new bestsellers text.
- **CAT-19 fixed.** Real products and collections without an image keep the empty dark frame. Shopify's sample drawing remains only on the editor placeholder card.
- **CAT-20 fixed.** The sort hover rule now applies to `.dp-sortselect`. Added `forced-colors` rules and a `backdrop-filter` fallback.
- **CAT-21 / CAT-22 fixed.** Collection and search cards use `h2`. All four callers in this lane pass `section_id`. `sizes` follows the column setting, and the 404 `sizes` value is corrected.
- **CAT-23 not fixed here.** It is the orchestrator's (`dp-global.js`).

### Needed in shared files (orchestrator)
- `assets/dp-chrome.css`, after `.dp-price__omnibus`: `.dp-price__unit { font-size: 12px; line-height: 1.45; color: var(--dp-fg-muted); }`. Without it the unit price shows in full white at body size.

### Renderer changes
- `tools/render/shopify.py`: added the `unit_price_with_measurement` filter, modelled on Shopify's.
- `tools/render/build.py` and `preview-shim.js`: the search summary uses the new plural key, and the shim writes `data-dp-live-text` on the results body, as the section response does.
- Preview artifact, not a theme issue: the shim rebuilds chip links with `section_id` in them. The theme's script strips that parameter.
