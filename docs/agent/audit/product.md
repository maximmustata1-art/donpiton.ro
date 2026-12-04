# Audit — lane `product` (product page)

Auditor scope: `sections/dp-main-product.liquid`, `sections/dp-related-products.liquid`, `templates/product.json`, `snippets/dp-product-gallery.liquid`, `snippets/dp-product-jsonld.liquid`, `assets/dp-product.css`, `assets/dp-product.js`. Context files I read: `snippets/dp-price.liquid`, `snippets/dp-product-card.liquid`, `assets/dp-global.js`, `layout/theme.liquid`, `snippets/dp-meta-tags.liquid`, the relevant parts of `config/settings_schema.json` and the `products.*` / `general.price.*` keys in both locales.

Testing: the static render was served on port 8814. I used Playwright with Chrome on all seven sample products at 320, 390 and 1440 px, with keyboard only, `reduced_motion="reduce"`, `forced_colors="active"` and JavaScript off. For the material and genuine-exotic cases I built a separate copy of the theme in `/tmp/product/theme`, changed only that copy's `preview_data.py`, and rendered it to `/tmp/product/site`. The repository and `/home/claude/donpiton-site` were not touched.

---

## 1. File inventory

| File | Status | Reason |
|---|---|---|
| `sections/dp-main-product.liquid` | Broken | Without JavaScript the form adds the wrong variant (PRD-01). The GPSR block shows placeholder text and never hides (PRD-02). |
| `sections/dp-related-products.liquid` | Sound | Uses the right recommendations URL and parameters. The whole section collapses when the request returns nothing or fails (rendered). |
| `templates/product.json` | Sound | |
| `snippets/dp-product-gallery.liquid` | Needs completion | Ignores the selected variant's media on load (PRD-06). 3D models stay blank until clicked (PRD-12). Thumbnail numbering is off when there is a 360° view (PRD-20). |
| `snippets/dp-product-jsonld.liquid` | Needs completion | Valid JSON and only one Product source per page. Brand, SKU fallback, GTIN and breadcrumb need fixes (PRD-14). |
| `assets/dp-product.css` | Needs completion | Sticky bar covers content and focus (PRD-07). Accordion still animates with reduced motion (PRD-15). No `forced-colors` rules (PRD-22). |
| `assets/dp-product.js` | Needs completion | Unavailable options are not announced (PRD-04, PRD-05). Ignores `quantity_rule` (PRD-09). Lightbox name and keyboard problems (PRD-11). No teardown (PRD-18). |

---

## 2. Findings

### PRD-01 · P1 · `sections/dp-main-product.liquid:75–88`
**Without JavaScript the wrong variant goes into the cart.** The hidden `<input name="id">` is fixed to `current_variant.id`. The option radios are named `dp-opt-<section>-<n>` and Shopify ignores them.
*Scenario:* a customer with scripts blocked, or on a slow connection before `dp-product.js` runs, opens "Geantă tote", picks "Mov" and taps "Adaugă în coș". The cart receives the blue (Albastru) variant.
*Verified:* rendered with JS off. The POST body was `id=46000000003000` (Albastru) next to `dp-opt-…-0=Mov`. Docs: https://shopify.dev/docs/storefronts/themes/best-practices/performance/render-essential-content-server-side.
*Fix:* render the hidden input without `name`, and have `DPProduct.connectedCallback` add `name="id"`. After the pills, add `<noscript>` with a labelled `<select name="id">` that lists every variant (`v.title`, plus the sold-out label when `v.available` is false, `selected` for `current_variant`). Hide the pill fieldsets with `html.no-js .dp-pform__options{display:none}` (the `no-js` class is already set in `theme.liquid`). Reuse the `.dp-label` legend style for the select's label.
*Locale:* none (uses `option.name` and `products.sold_out`).

### PRD-02 · P1 · `sections/dp-main-product.liquid:18–21, 195–211`; `locales/*.json products.safety_fallback`
**The GPSR block never hides and shows placeholder text.** The block has no condition around it. When `donpiton.gpsr` and `settings.legal_gpsr` are both empty, it shows the trader's identity under "Comerciant" (the seller is not necessarily the manufacturer or the EU responsible person that GPSR asks for). If the trader identity is also empty, it prints "Datele producătorului sau ale persoanei responsabile din UE vor fi completate înainte de lansare."
*Scenario:* on every one of the seven sample products a customer opens "Siguranța produsului (GPSR)" and reads a "to be completed before launch" note. That is placeholder text a customer can see (brief 4.3), and brief 9.5 says this block should hide itself.
*Verified:* rendered (all seven products show the fallback sentence). The fallback to `settings.legal_gpsr` is correct as a store-wide default and is used correctly.
*Fix:* wrap the whole `<details>` in `{%- if gpsr != blank -%}` (after the existing fallback to `settings.legal_gpsr`). Remove the trader-identity branch and the `safety_fallback` branch. Delete `products.safety_fallback` from both locales, or leave it unused. List the missing GPSR data as a P0 founder input (0 of 7 sample products have it, and `legal_gpsr` is empty).

### PRD-03 · P2 · `sections/dp-main-product.liquid:156–161`; `products.material_missing`
**Material case (d) makes a claim no data supports.** When the flag is true and the material is empty, the Material block reads "Materialul exact este precizat în descrierea piesei." and then "Piele exotică autentică". The theme cannot know whether the description states the material. In the test the description actually said the material "este în curs de confirmare".
*Verified:* rendered in the copy with `genuine_exotic: true` and no `leather_type`. Output: `Material · Materialul exact este precizat în descrierea piesei. · Piele exotică autentică`.
*Fix:* when `leather` is blank, print only the genuine statement and drop the `material_missing` paragraph. Remove the `products.material_missing` key. Founder input: any product with the flag set needs `donpiton.leather_type` filled in.

### PRD-04 · P2 · `sections/dp-main-product.liquid:84–87`; `assets/dp-product.js:261–273`; `assets/dp-product.css:116–118`
**Sold-out and missing combinations are shown only visually.** They get a dashed border, line-through or 40 % opacity from classes added by JavaScript. There is no text for screen readers (`products.option_unavailable` exists but is never used) and nothing on the server render, so no-JS and first paint show nothing. The `is-missing` text at 40 % opacity is about 3.7:1 on #050505, which is below the 4.5:1 needed for 12 px text, and those pills remain selectable.
*Verified:* read, and rendered (the fieldset markup has no state text).
*Fix:* build the picker from `option.values` as `product_option_value`s. Use `value.available` and `value.selected` (instead of comparing strings with `option.selected_value`) to render `is-soldout` on the server. Add `<span class="dp-sr" data-dp-opt-state>, {{ 'products.option_unavailable' | t }}</span>` inside `.dp-pillopt__label` when a value is unavailable, and toggle it in `updateAvailability()`. Keep the radios enabled. Raise `.is-missing` to at least `opacity:.55` (about 5:1) or use `var(--p-mute)`.
*Docs:* https://shopify.dev/docs/api/liquid/objects/product_option_value. It offers `available`, `id`, `name`, `product_url`, `selected`, `swatch` and `variant`. `product_url` is needed only for combined listings, and there are none here.

### PRD-05 · P2 · `assets/dp-product.js:248–284`; `sections/dp-main-product.liquid:70`
**A variant change is not announced properly.** Only the price container has `aria-live="polite"`, and it is replaced as a whole ("Preț obișnuit 3.900 lei TVA inclus"). The button changing to "Epuizat"/"Indisponibil" and the selected value are not announced. With a missing combination (`unavailable`), the price and URL keep the previous variant's values and nothing is said.
*Fix:* add one visually hidden `<p class="dp-sr" role="status" data-dp-variant-status></p>` in the info column. In `onOption()`, set its text to the selected values plus the state label (e.g. "Mov · Adaugă în coș" / "Mov · Stoc epuizat" / "Indisponibil"). Remove `aria-live` from `[data-dp-price]` so the same thing is not announced twice.
*Locale:* none. The existing `products.add_to_cart` / `sold_out` / `unavailable` labels are enough.

### PRD-06 · P2 · `snippets/dp-product-gallery.liquid:11`; `assets/dp-product.js:165`
**The gallery ignores the selected variant's image when the page opens.** `first_media` is assigned but never used, and `Gallery` always starts at slide 0. If a shared link `/products/geanta-tote?variant=<Galben>` arrives from an ad, Shopify selects Galben (radio, id and price are correct), but the photo shown is the first one, "patru culori".
*Verified:* read. The rendered test of `?variant=` could not prove this, because the static preview ignores query strings (a preview limitation).
*Fix:* in `DPProduct.connectedCallback`, after the gallery is built, find the variant whose `id` equals `idInput.value` and call `this.gallery.goToId(v.media)` with `behavior:'auto'`. Alternatively, put `data-start-media="{{ first_media.id }}"` on `[data-dp-gallery]` and use it. Give the matching slide `loading="eager"` when it is not the first slide.

### PRD-07 · P2 · `assets/dp-product.css:173–181`
**The sticky bar on phones covers the end of the page and focused elements (WCAG 2.4.11).** The bar is about 90 px tall and stays visible once the main button has scrolled away, but nothing reserves space for it. At the bottom of the page the footer language switch (RO / EN) sits permanently under the bar. While tabbing, focus lands under the bar on the related-product links, "Despre", "Jurnal", "Retrageți-vă din contract aici", RO and EN.
*Verified:* rendered, 390×844. `body` padding-bottom is 0 and `scroll-padding-bottom` is auto. The safe-area inset is applied correctly.
*Fix (dp-product.css only):* under `@media (max-width:749px)`, add `body:has(.dp-sticky){padding-bottom:calc(90px + env(safe-area-inset-bottom))}` and `html:has(.dp-sticky.is-visible){scroll-padding-bottom:calc(100px + env(safe-area-inset-bottom))}`.

### PRD-08 · P2 · `assets/dp-global.js:35–50` (orchestrator) via `assets/dp-product.js:303–321`
**A request that hangs leaves the button disabled for good.** `request()` has no `AbortController` timeout. If `/cart/add.js` never answers (for example on a captive-portal network), the button stays on "Se adaugă…" and disabled. The `catch` branch is correct and was verified with a 422: the message from `description` appears in the `role="alert"` box and the button comes back.
*Verified:* rendered. I replaced `DonPiton.cart.add` with a promise that never settles, and after 3 s the button was still `[disabled, "SE ADAUGĂ…"]`.
*Fix (shared file, orchestrator):* in `request()`, add an `AbortController` with a timeout of about 15 s. On abort, throw an `Error(strings.cartError)`.

### PRD-09 · P2 · `sections/dp-main-product.liquid:101`; `assets/dp-product.js:234, 240`
**The quantity selector ignores `variant.quantity_rule`.** It hard-codes `min=1 max=99 step=1`. A variant with a minimum of 2 or an increment of 2 is accepted on the page and then rejected by the cart with a 422.
*Fix:* render `min="{{ current_variant.quantity_rule.min }}"`, `step="{{ current_variant.quantity_rule.increment }}"` and `max="{{ current_variant.quantity_rule.max }}"` (only when it is set, otherwise leave `max` off). Set `value` to the minimum. Add `"qmin"`, `"qmax"` and `"qstep"` to each variant in the `data-dp-variants` JSON. Clamp and step in `stepQty()` and on `change`, and update the attributes in `onOption()`. Do not show inventory numbers.

### PRD-10 · P2 · `sections/dp-main-product.liquid:79–91`
**The size option has no link to the guide page (brief 8.6).** No link is rendered for a "Mărime"/"Size" option, and no setting points to the guide page (`templates/page.guide.json` exists and the sample page is `/pages/ghid`).
*Fix:* add section settings `{ "type":"page","id":"size_guide_page","label":"Size guide page" }` and `{ "type":"text","id":"size_option_names","label":"Option names that get the size-guide link","default":"Mărime, Size" }`. Inside the legend's fieldset, when `option.name` matches and the page is set, add `<a class="dp-link dp-opt__guide" href="{{ section.settings.size_guide_page.url }}">{{ 'products.size_guide' | t }}</a>`.
*Locale:* `products.size_guide`: ro "Ghid de mărimi", en "Size guide".

### PRD-11 · P2 · `assets/dp-product.js:99–125`; `snippets/dp-product-gallery.liquid:45`
**Lightbox problems.** The close button's accessible name is "×". The dialog label is hard-coded in JavaScript as `'Zoom'`/`'Zoom imagine'`, not translated. Once zoomed (`scale(2.2)`), the image can be panned only by moving a pointer, so keyboard users cannot reach most of it (2.1.1 / 2.5.7). `data-alt` uses `media.alt` without the product-title fallback the gallery image has. Escape, return of focus and `showModal()` all work (rendered).
*Fix:* render the strings as data attributes on `[data-dp-gallery]` (`data-label-close="{{ 'products.close' | t | escape }}"`, `data-label-lightbox="{{ 'products.lightbox_label' | t | escape }}"`) and read them in `Lightbox`. Add arrow-key panning when zoomed: a keydown on the dialog moves `transformOrigin` in 10 % steps. Use `data-alt="{{ media_alt | escape }}"`.
*Locale:* `products.lightbox_label`: ro "Imagine mărită", en "Enlarged image".

### PRD-12 · P2 · `snippets/dp-product-gallery.liquid:58–61`; `assets/dp-product.js:161–176`
**3D models are likely blank until someone interacts with them.** `model_viewer_tag` outputs `<model-viewer>`, but Shopify's viewer is loaded only on `pointerdown`/`focusin` inside the slide. Until then the element is not upgraded, so the poster does not show either, and customers see an empty slide with nothing that invites a tap.
*Verified:* read only. No sample product has a model, and the preview cannot load Shopify features.
*Fix:* call `loadModel(m)` when the model slide becomes current in `setCurrent()`, and keep the interaction listeners as a fallback.

### PRD-13 · P2 · `sections/dp-main-product.liquid:124–127, 142`; `config/settings_schema.json` (orchestrator)
**Default business facts appear on every product page.** `payment_note` defaults to "Card, Apple Pay, Google Pay, ramburs", and `delivery_promise` defaults to "Livrare în România prin curier". Both are printed next to the buy button. They are factual claims that nobody has confirmed (brief 3.4, "no invented business facts"). This is the rendered output today.
*Fix (orchestrator):* remove both defaults from `settings_schema.json` so the fields are empty. The section already hides the delivery line when it is empty and falls back to the neutral `products.payment_note` ("Prețul include TVA. Metodele de plată disponibile apar la finalizarea comenzii.").

### PRD-14 · P3 · `snippets/dp-product-jsonld.liquid:20–61`
**JSON-LD details.** The output is valid JSON, including a title with `"`, `&` and `<i>` (rendered). There is exactly one Product source per page, one `Offer` per variant with a decimal price, `priceCurrency`, a schema.org availability URL and the variant URL, and no rating or review. The problems:
- (a) `brand` comes from `product.vendor`. Shopify fills that from whatever the founder types, so it may read "Don Piton". The visible vendor label (line 61) uses the same field.
- (b) `sku` falls back to the variant ID, which is not a SKU.
- (c) `barcode` is never output as `gtin`.
- (d) `BreadcrumbList` falls back to `product.collections.first`, while the visible breadcrumb shows only Acasă › product when there is no collection context. On the rendered Portofel bifold page, the JSON-LD lists "The Vault" but the page does not.

*Fix:*
- (a) use `"name": {{ 'products.vendor_fallback' | t | json }}` ("don piton"). Founder input: set every product's vendor to "don piton".
- (b) output `sku` only when it is not blank.
- (c) add `{%- if v.barcode != blank %}"gtin": {{ v.barcode | json }},{% endif %}` inside each Offer.
- (d) build the crumb from `collection` only, the same as the visible breadcrumb.

*structured_data:* `{{ product | structured_data }}` would output a `ProductGroup` with variants, but it takes the brand from the vendor and has no `material` or BreadcrumbList. Keeping the custom snippet is the cleaner single source here. Docs: https://shopify.dev/docs/api/liquid/filters/structured_data.

### PRD-15 · P3 · `assets/dp-product.css:168, 190–194`
**The accordion still animates with reduced motion.** The reduced-motion reset targets `*`, `::before` and `::after`, not `::details-content`. The computed `transition-duration` stays `0.5s` with `prefers-reduced-motion: reduce` (rendered).
*Fix:* inside the reduced-motion block, add `.dp-acc__item::details-content{transition:none}`.

### PRD-16 · P3 · `locales/*.json products.sold_out`; `assets/dp-product.js:316`
The button reads "Epuizat", but brief 8.6 specifies "Stoc epuizat". The error fallback uses "Indisponibil" instead of the existing `products.error_generic`.
*Fix:* change ro `products.sold_out` to "Stoc epuizat" (en stays "Sold out"). Add `data-label-error="{{ 'products.error_generic' | t | escape }}"` and use it as the fallback in `catch`.

### PRD-17 · P3 · `sections/dp-main-product.liquid:116–118`
When the selected variant is sold out on load, the dynamic-checkout wrapper is not hidden. JavaScript hides it only after an option change.
*Fix:* add `{% unless current_variant.available %}hidden{% endunless %}` on `[data-dp-checkout]`. `payment_button` is present on purpose, controlled by the section setting `show_dynamic_checkout` (default on). That is allowed by brief 8.6.

### PRD-18 · P3 · `assets/dp-product.js:209–239, 335–350`
**Theme-editor robustness.** The elements re-initialise naturally on `shopify:section:load`, because the custom element's `connectedCallback` runs again. But there is no `disconnectedCallback`:
- the gallery and sticky-bar `IntersectionObserver`s are never disconnected;
- a no-op `popstate` listener is added on every connect;
- the scrub `requestAnimationFrame` is not cancelled;
- videos are not paused on unload.

There is no `shopify:block:select` handling, because the section has no blocks and the accordions are hard-coded.
*Fix:* store the observers and the rAF id on the instance and disconnect or cancel them in `disconnectedCallback`. Pause `video` elements there. Delete line 238. Wrap `history.replaceState` in `try`.

### PRD-19 · P3 · `assets/dp-product.js:34, 201`
**The 360° video downloads in full at page load.** `setCurrent(0, true)` calls `scrub.load()`, which sets `preload='auto'`. This competes with the poster and LCP on phones.
*Fix:* load when the 360° slide is current and has been seen once by `IntersectionObserver` (`first` only when the slide is in the viewport), and use `preload='metadata'` until the first pointer or range input.

### PRD-20 · P3 · `snippets/dp-product-gallery.liquid:41, 85`
When a 360° view is present, the slides are numbered out of `total` (media + 1) but the thumbnails out of `product.media.size`. The same image is then "2 din 7" on the slide and "1 din 6" on the thumbnail.
*Fix:* in the thumbnails, use `n: forloop.index | plus: offset, total: total`.

### PRD-21 · P3 · `sections/dp-main-product.liquid:48, 68, 234, 202`
`product.title` (h1, breadcrumb, sticky bar) and `settings.legal_company_name` are printed without `| escape`. If a title contains HTML, the markup is rendered (rendered: `<i>co</i>` became italic).
*Fix:* add `| escape`.

### PRD-22 · P3 · `assets/dp-product.css`
There are no `@media (forced-colors: active)` rules. The checked pill relies on a white background, the current thumbnail on a white border, and the accordion +/− on pseudo-element backgrounds. All of these collapse in Windows high-contrast mode.
*Verified:* read; the rendered computed styles do not show the forced palette.
*Fix:* add `.dp-pillopt input:checked + .dp-pillopt__label{outline:2px solid Highlight}`, `.dp-gal__thumb.is-current{outline:2px solid Highlight}` and `.dp-acc__sign::before,.dp-acc__sign::after{background:CanvasText}`.

### PRD-23 · P3 · `sections/dp-main-product.liquid:133`
The alt fallback for the guarantee image is hard-coded Romanian ('Garanție legală de conformitate'), so English pages get a Romanian alt.
*Locale:* `products.guarantee_alt`: ro "Garanție legală de conformitate", en "Legal guarantee of conformity".

### PRD-24 · P3 · `snippets/dp-price.liquid:62–64` (price owner)
"TVA inclus" is printed regardless of the store's tax setting, and the unit price (`variant.unit_price`) is never shown. Variant changes refresh the price block, including compare-at and Omnibus, through section rendering. That works correctly; only the sticky price is formatted client-side.
*Fix:* wrap the VAT note in `{% if cart.taxes_included %}`. Unit price is optional for leather goods; propose it only if the founder sells by measure.

### PRD-25 · P3 · founder note (brief 8.16)
`donpiton.lowest_price_30d` is stored per product and applied to every variant. If variants are ever priced differently, the Omnibus line will be wrong for some of them. It must be a `money` metafield, because a decimal number would print 100 times too small through `| money`.

---

## 3. Verified sound

**Material and genuine-exotic statement (brief 3.4).** Rendered in `/tmp/product/site`. Material text comes only from `donpiton.leather_type`, and the genuine statement only from `donpiton.genuine_exotic == true`. Nothing is read from tags, vendor, type or title.

| Case | Material block | Card line | JSON-LD `material` | Genuine text anywhere |
|---|---|---|---|---|
| (a) flag true, material "Piele de șopârlă" | "Piele de șopârlă" + "Piele exotică autentică" | material | "Piele de șopârlă" | only in the Material block |
| (b) flag false, material "Piele bovină presată" | material only | material | material | none. `cites_note` is suppressed (the test value "NU TREBUIE AFISAT" did not render) |
| (c) both empty | block absent, heading included | absent | absent | none |
| (d) flag true, no material | "…precizat în descrierea piesei." + genuine | absent | absent | Material block (see PRD-03) |

- Alt text and the meta description never contain material or genuine text (read: `media.alt | default: product.title`; `dp-meta-tags` uses `page_description`).
- `donpiton.origin` renders only when set (case a shows "Origine · Indonezia").
- "Origine legală" (`donpiton.cites_note`) renders only with the flag true.
- The edition badge renders only from `donpiton.edition`.
- No "certified", "ethically sourced", scarcity, stock-count or review text exists in the lane. `general.*` and `products.*` were checked.

**`dp` metafields read by the product page** (key → expected type → when empty):

| Key | Expected type | When empty |
|---|---|---|
| `leather_type` | single-line text | Material block hidden unless the flag is true |
| `genuine_exotic` | boolean | No statement (a text value "true" would also safely show nothing) |
| `edition` | single-line text | Badge hidden |
| `dimensions` | single- or multi-line text | Block hidden |
| `care` | multi-line text | Block hidden |
| `origin` | single-line text | Block hidden |
| `cites_note` | multi-line text | Block hidden; also requires the flag |
| `gpsr` | multi-line text | Falls back to `settings.legal_gpsr`, then wrongly to the trader identity or placeholder (PRD-02) |
| `scrub_video_url` | URL | 360° slide absent unless `scrub_video` is set |
| `scrub_video` | file reference (video; its mp4 source is used) | 360° slide absent unless `scrub_video_url` is set |
| `scrub_anchors` | JSON | Linear scrub across the full length |
| `lowest_price_30d` | money (in `dp-price`) | No strike-through and no Omnibus line, current price only |

Do not define any of these as rich text: `.value | escape` would print the object.

**Other behaviour checked:**
- Single-variant products hide the picker: Portofel bifold has 0 fieldsets (rendered).
- The picker is a fieldset with a legend and native radios. Unavailable values stay selectable (read and rendered).
- On option change with JavaScript (rendered on Geantă tote → Mov):
  - hidden `id` updated;
  - `?variant=` set with `history.replaceState`;
  - gallery moved to the variant's featured media;
  - price block re-rendered from the section;
  - SKU updated when shown;
  - button states ready / sold / unavailable mapped.
- Opening a sold-out `?variant=`: Liquid uses `selected_or_first_available_variant`, so the radios, disabled button, "Epuizat" label and price come from that variant (read; the preview ignores query strings).
- Add to cart with JavaScript:
  - goes through `DonPiton.cart.add` (`/cart/add.js`);
  - the button is disabled with "Se adaugă…";
  - success shows "Adăugat în coș" and then opens the drawer, or redirects when `cart_type` is `page` (`cart.open()`);
  - the button is re-enabled after 1.8 s;
  - a 422 message is shown in `role="alert"` and the button is re-enabled;
  - double submit is blocked (`add()` returns while disabled, and the sticky button goes through the same guard).
- Without JavaScript the form is a plain POST to `/cart/add` (rendered; see PRD-01 for the variant problem).
- Quantity has a label, named −/+ buttons at 48×48 and a minimum of 1 (rendered).
- Gallery images:
  - first image `loading="eager" fetchpriority="high"`, the rest lazy;
  - `widths` 600–1600 with `sizes` "(min-width:1100px) 56vw, 100vw";
  - width and height present;
  - alt falls back to the product title.

  Rendered on all seven products.
- **Missing alt on `/products/jacheta-piele-piton/` and `/products/port-card-lzrd/`.** These `<img>` elements are the fallback image that `video_tag` puts inside `<video>`. Shopify's own `video_tag` output does the same (docs example: https://shopify.dev/docs/api/liquid/filters/video_tag). Browsers that support video never render or expose that fallback, so it is neither a theme defect nor a real accessibility problem. Real Shopify also adds `aria-label` from the media alt to `<video>`, which the preview renderer omits. The thumbnails carry `alt=""` together with an `aria-label`, which is correct.
- Video uses `video_tag` with `preload: 'none'` and controls. External video uses `external_video_tag`. Both pause when their slide leaves the view.
- The 360° view has an accessible range input as the drag alternative, and the mouse-move scrub is off with reduced motion (read).
- Thumbnails, prev/next buttons, track arrow keys and the counter work. Focus rings are visible on every control in the info column (rendered keyboard pass). The lightbox is a native modal `<dialog>`: Escape closes it and focus returns to the zoom button (rendered).
- Information blocks are `<details>/<summary>` and work without JavaScript. Every data block hides itself with its heading when empty, except GPSR (PRD-02).
- Shipping and returns links to the withdrawal page (`settings.legal_withdrawal_url`, falling back to `/pages/retragere`, which exists).
- The legal guarantee notice comes from `settings.legal_guarantee_image` or `legal_guarantee_text`, with the optional `legal_guarantee_url`. It hides when both are empty and is separate from any commercial warranty (none exists in the theme). The default text "2 ani de la livrare" agrees with OUG 140/2021; flag the wording for the founder's review.
- Omnibus (brief 9.4): `dp-price` shows the struck-through compare-at price only when it is higher than the price **and** `donpiton.lowest_price_30d` is set, always together with "Cel mai mic preț din ultimele 30 de zile: …" (read). This applies on the product page and in related-product cards.
- Related products:
  - URL is `routes.product_recommendations_url?section_id&product_id&limit&intent=related`, fetched lazily;
  - the section is 0 px with no heading when the response is empty or HTTP 500 (rendered);
  - cards go through `dp-product-card` and `dp-price`.
- One `<h1>` per product page. No horizontal overflow at 320 px on three products (rendered).
- JSON-LD parses on all seven products.
- No console errors on any product page other than blocked external media (rendered).
- Brand spelling in the lane and in `products.*`: every customer-facing string is lowercase "don piton" (`products.vendor_fallback`, and "don piton" in descriptions). The only risk is the vendor field (PRD-14a) in the vendor label and JSON-LD `brand`; CSS upper-cases the label visually.

---

## 4. Could not verify

- The real `?variant=` server behaviour, `option_values`/`product_option_value`, and dynamic-checkout rendering. The static preview ignores query strings and fakes the payment button.
- 3D model and 360° scrub behaviour with real media, and Shopify-hosted video captions. No sample product has a model or a 360° video, and external media is blocked.
- Real 422 bodies from `/cart/add.js` (simulated in the page) and the drawer's focus handling after add, which belongs to the cart lane. After add, focus stayed on `body`.
- Forced-colors rendering (Chrome's computed styles do not show the forced palette).
- Lighthouse and LCP numbers (offline; static review only, see PRD-19).

---

## 5. Proposals

- Make the information accordions section blocks, so the founder can reorder them and `shopify:block:select` can open the selected one (a new editor feature; needs approval).
- Swatches from `product_option_value.swatch` for colour options (a visual change; needs approval).

---

## Build phase — what was done

Files changed: `sections/dp-main-product.liquid`, `snippets/dp-product-gallery.liquid`, `snippets/dp-product-jsonld.liquid`, `assets/dp-product.js`, `assets/dp-product.css`. `sections/dp-related-products.liquid` and `templates/product.json` needed no change. No locale keys were added: every string used already existed. The renderer was not changed.

### Status of each finding

**Fixed**
- PRD-01 to PRD-07, PRD-09 to PRD-12, PRD-14 (a–d), PRD-15 and PRD-17 to PRD-23.
- PRD-16: `error_generic` is now the error fallback, and the sold-out label reads „Stoc epuizat”.
- PRD-13: the payment line follows `cart.taxes_included`.

**Also fixed (from the rendered-preview review)**
- The desktop info column no longer has a hidden inner scroll area.
- The phone sticky bar follows the main button's real position.

**Not fixed in this lane**
- PRD-08 is in the orchestrator's file (the timeout is now in `dp-global.js`). PRD-24 is in `dp-price` (catalogue lane). PRD-25 is a founder note.
- PRD-14a: the visible vendor label still prints the Shopify vendor field (founder data). Founder input: set the vendor to "don piton".

### Customer-visible changes
- Without JavaScript, the colour pills are replaced by a plain variant list, so the chosen variant is the one added.
- The product-safety block appears only when manufacturer or EU responsible-person data exists. There is no more "will be completed" sentence and no trader block.
- A product marked genuine exotic but with no material entered shows only „Piele exotică autentică”.
- Sold-out and unavailable choices are marked when the page loads and are read out as "indisponibil". Unavailable pills are a little more legible.
- Changing a choice is announced, for example "Mov · Adaugă în coș".
- A shared `?variant=` link opens the gallery on that variant's photo.
- The quantity follows the variant's minimum, increment and maximum.
- Clothing size options can link to the guide page. It appears once "Size guide page" is chosen in the product section settings.
- The zoom view has a named close button ("Închide"), a translated label and keyboard zoom and pan (Enter, arrow keys).
- A 3D model loads when its slide is shown.
- A 360° view downloads in full only once someone turns the piece.
- On phones the sticky bar no longer covers the page end or focused links, and it hides after a jump back to the top.
- On desktop the info column scrolls with the page when it is taller than the screen.
- The accordion does not animate under reduced motion.
- Windows high-contrast mode shows the selected pill, the current thumbnail and the +/− icons.
- The payment line reads „Prețul include TVA. …” only when prices include tax.
- The shop-pay buttons are hidden for a sold-out variant from the first paint.
- Thumbnail numbering matches the slides when a 360° view is present.
- JSON-LD: brand "don piton", a SKU only when one exists, a `gtin` from the barcode, and the breadcrumb matches the visible one.

### Tests
Playwright with Chrome on all seven products at 320, 390 and 1440 px, with JavaScript off, keyboard only, reduced motion, an editor-style detach and re-attach (no doubled listeners), and simulated 422, quantity-rule and sold-out cases. The material cases (a)–(d), escaping and GPSR were checked in a modified copy, as were the size-guide link and the 360° view. The console was clean, and `node --check` and the static checker passed with no errors in the lane.

**Not tested:** real Shopify `?variant=` rendering, 3D and 360° playback with real media, and the payment button.
