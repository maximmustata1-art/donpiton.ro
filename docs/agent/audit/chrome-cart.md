# Audit — lane `chrome-cart` (site chrome and cart)

Auditor: chrome-cart lane, 30 Nov 2026. Read-only audit of the header, menu, search overlay, announcement bar, footer, cart drawer, cart page, localization and logo snippets, `dp-chrome.css`, `dp-chrome.js`, and the cart/fetch parts of `dp-global.js`. Browser checks ran on the static render (`/home/claude/donpiton-site`, port 8811) with Playwright and Chrome; scripts are in `/tmp/chrome-cart/`.

Verification tags: **rendered** = seen in the browser on the static render; **read** = from the code; **docs** = shopify.dev (the URL is given).

---

## 1. File inventory

| File | Status | Reason |
|---|---|---|
| `sections/dp-header.liquid` | Needs completion | No account link (CC-05); the search button's accessible name doesn't contain its visible label in Romanian (CC-16); no `header`/banner landmark (CC-17). |
| `sections/dp-announcement.liquid` | Sound | Renders nothing when empty (shows an editor-only note); text escaped; can't be dismissed, so it uses no storage. |
| `sections/dp-footer.liquid` | Needs completion | Brand name spelled wrong in the consent text (CC-07); Romanian-only setting values override the English locale (CC-12); an empty trader `<p>` is left when every field is blank (CC-21); focus doesn't move to the newsletter success message (CC-20). |
| `sections/dp-cart-drawer.liquid` | Needs completion | The tax note is hard-coded (CC-06); no home link in the empty state, no unit price, and the quantity input's name lacks the product (CC-14). |
| `sections/dp-main-cart.liquid` | Needs completion | Same as the drawer, plus the hard-coded `'Coș'` heading fallback (CC-12) and invented "promises" shown from default settings (CC-04). |
| `sections/header-group.json` | Sound | — |
| `sections/footer-group.json` | Needs completion | `consent_text` says "Don Piton" (CC-07); Romanian values for `withdrawal_label`, `consent_text` and the headings mask the locale strings (CC-12). |
| `templates/cart.json` | Sound | Heading "Coș" only; see CC-12. |
| `snippets/dp-localization.liquid` | **Broken** | The language buttons post `locale_code`; Shopify expects `language_code` (CC-01). |
| `snippets/dp-logo.liquid` | Sound | Lowercase "don piton" wordmark; the SVG is `aria-hidden`; alt falls back to `shop.name`. |
| `assets/dp-chrome.css` | Needs completion | Safe-area insets missing on fixed chrome (CC-18); forced-colours focus and active states (CC-19); light-header language contrast at 4.06:1 (CC-15); the fixed header shifts when scrolling is locked (CC-18). |
| `assets/dp-chrome.js` | Needs completion | Opening the drawer focuses the backdrop `<div>`, so focus never enters the dialog (CC-02); no visible loading state or error state in predictive search (CC-10); listeners double up on reconnect (CC-22). |
| `assets/dp-global.js` (orchestrator) | Needs completion | No request queue (CC-03); the bfcache refresh only updates the count (CC-08); no fetch timeout; add uses three requests instead of `sections` (CC-11). |

Nothing in the lane is unused. `DonPitonConfig.freeShippingThreshold`, `currency` and `shopCurrency` in `layout/theme.liquid` are dead config: nothing in `assets/` reads them (grep).

---

## 2. Findings

### P1

**CC-01 · P1 · `snippets/dp-localization.liquid:31` — the language switcher posts the wrong field name**
- What: each language button is `<button type="submit" name="locale_code" value="…">`. Shopify's localization form reads `language_code` (and `country_code`). The documentation says the selector "needs to contain an input with the attribute name="language_code"".
- Scenario: an English-speaking visitor taps "EN" in the header, menu or footer. The form posts `locale_code=en` to `/localization`, Shopify ignores the unknown field, and the page reloads in Romanian. The language switch never works, with or without JavaScript.
- Verified: read; rendered (all six buttons post `locale_code`); docs https://shopify.dev/docs/storefronts/themes/markets/multiple-currencies-languages
- Fix: change `name="locale_code"` to `name="language_code"`. Nothing else changes: the submit-button pattern already works without JavaScript and keeps the design.

**CC-02 · P1 · `assets/dp-chrome.js:583` and `:562` — opening the cart drawer never moves focus into it**
- What: `open()` focuses `this.querySelector('[data-dp-drawer-close]')`. The first match is the backdrop `<div class="dp-drawer__overlay" data-dp-drawer-close aria-hidden="true">` (dp-cart-drawer.liquid:16), which can't take focus, so `focus()` does nothing. `fallbackFocus()` (used after a re-render) has the same bug. Separately, after an add-to-cart, `lastFocus` is `<body>`, because `dp-product.js` disables the Add button while the request runs. Escape therefore returns focus to the top of the page.
- Scenario: a keyboard or screen-reader user presses "Adaugă în coș". The drawer opens visually, but focus stays on `<body>` behind an `inert` page: the dialog isn't announced and the user is lost until they press Tab. After Escape, focus lands at the start of the document, not on the Add button. The same happens when opening from the header: focus stays on `<body>` until Tab is pressed.
- Verified: rendered (`document.activeElement` is BODY 950 ms after opening; `querySelector('[data-dp-drawer-close]')` returns the overlay div); read.
- Fix: target the button: `this.querySelector('.dp-drawer__close')` or `button[data-dp-drawer-close]`, in both `open()` and `fallbackFocus()`. Brief 8.7 asks for the heading or the added line after an add: give `#DpCartDrawerTitle` `tabindex="-1"` and focus it when the open comes from an add (pass `{ source: 'add' }` in the `dp:cart:open` detail). In `open()`, if `document.activeElement` is `body` or disabled, take the opener from the event detail. `cart.open(opener)` in `dp-global.js` should forward it, and `dp-product.js` should pass `this.atc`. That is a change to an orchestrator-owned file plus the product lane.

**CC-03 · P1 · `assets/dp-global.js:328–338` (orchestrator) — cart requests aren't queued**
- What: `cart.add`, `cart.change` and `cart.update` call `fetch` straight away. `dp-chrome.js` only debounces per line key (280 ms). Two different lines, or a second tap on the same line after the debounce while the first request is still in flight, send parallel `change.js` requests. Brief 8.7 requires a queue.
- Scenario: on a slow 4G phone, the customer taps "+" on line A and then "−" on line B within a second. Two `/cart/change.js` POSTs run at once. Shopify can apply them in either order, and each response describes a different cart. The UI keeps whichever section refresh finished last (`reqId`), so the subtotal or the header count can show a state the server no longer has until the next change.
- Verified: read. The static shim answers synchronously from localStorage, so the race can't be reproduced there.
- Fix: in `dp-global.js`, chain every mutating cart call through one promise (`let queue = Promise.resolve(); const enqueue = (fn) => (queue = queue.then(fn, fn));`) and wrap `add`, `change` and `update` in it. Keep the existing `dp:cart:change` emit after each one.

**CC-04 · P1 · `config/settings_data.json` (orchestrator) + `sections/dp-main-cart.liquid:166–170`, `dp-cart-drawer.liquid:162`, `dp-footer.liquid:176` — invented business facts shown to customers**
- What: the default theme settings ship `payment_note: "Card, Apple Pay, Google Pay, ramburs"` and `delivery_promise: "Livrare în România prin curier"` (also as schema defaults in `settings_schema.json`). The footer, the drawer and the cart page print them whenever they are non-empty.
- Scenario: the store goes live before the founder has activated cash on delivery ("ramburs") or Apple Pay. A customer reads "ramburs" under the checkout button, expects to pay on delivery, and finds no such option at checkout. Brief 3.4 forbids inventing payment and delivery facts.
- Verified: read. (In the static render the pay note isn't printed, because the build's settings differ.)
- Fix: set `payment_note` and `delivery_promise` to `""` in `settings_data.json` and remove the two `default`s in `settings_schema.json`. The real payment methods already render as icons from `shop.enabled_payment_types` in the footer. List both values as founder inputs (Theme settings → Shopping). `returns_promise` ("Drept de retragere 14 zile de la primire") restates the legal minimum and can stay.

### P2

**CC-05 · P2 · `sections/dp-header.liquid` — no customer account link**
- What: no file in the theme references `shop.customer_accounts_enabled`, `routes.account_url` or `routes.account_login_url` (grep). Brief 8.11 requires the entry point when customer accounts are on.
- Scenario: a returning customer wants to see an order. The header has no account entry, so they must find Shopify's hosted login URL some other way.
- Verified: read (grep across the theme).
- Fix: in `.dp-header__actions`, before the cart pill, add the following when `shop.customer_accounts_enabled`: `<a class="dp-header__text dp-header__account" href="{% if customer %}{{ routes.account_url }}{% else %}{{ routes.account_login_url }}{% endif %}">` with the same pattern as Search (a scramble span with `aria-hidden` and a `.dp-sr` name). Hide it below 750 px like `.dp-header__search-toggle`, and add the same link to the menu's utility column for phones. Shopify's newer account web component was not checked and is not needed for the existing header.
- New locale keys:
  - `header.account.word`: ro „Cont”, en "Account"
  - `header.account.login`: ro „Intră în cont”, en "Log in"
  - `header.account.account`: ro „Contul tău”, en "Your account"

**CC-06 · P2 · `dp-cart-drawer.liquid:151`, `dp-main-cart.liquid:147`, locale `cart.taxes_shipping` — the tax note ignores the store's tax settings**
- What: "TVA inclus · livrarea se calculează la finalizare" is always printed. Brief 9.4: "do not hard-code 'TVA inclus' if the settings say otherwise". The note also has no link to the shipping policy (brief 8.7).
- Scenario: the founder's store is set to show prices without tax (or a market is set up without VAT included). The cart still tells the customer that VAT is included, and the checkout total then rises.
- Verified: read.
- Fix: `{% if cart.taxes_included %}{{ 'cart.taxes_included_shipping_html' | t: link: shipping_link }}{% else %}{{ 'cart.taxes_excluded_shipping_html' | t: … }}{% endif %}`, where the link is `shop.shipping_policy.url`, printed only when the policy exists.
- New locale keys:
  - `cart.taxes_included_shipping_html`: ro „TVA inclus. <a href="{{ link }}">Livrarea</a> se calculează la finalizarea comenzii.”, en "VAT included. <a href=\"{{ link }}\">Shipping</a> calculated at checkout."
  - `cart.taxes_excluded_shipping_html`: ro „Taxele și <a href="{{ link }}">livrarea</a> se calculează la finalizarea comenzii.”, en "Taxes and <a href=\"{{ link }}\">shipping</a> calculated at checkout."
  - plain variants without the link (`cart.taxes_included_shipping`, `cart.taxes_excluded_shipping`) for when there is no shipping policy.

**CC-07 · P2 · brand name spelled "Don Piton" in customer-facing text**
- Every customer-facing string in the lane and in the locales' `general`, `header`, `footer` and `cart` namespaces that does not write "don piton":
  1. `locales/ro.default.json:103`, `footer.newsletter.consent`: „…de la Don Piton…”
  2. `locales/en.json:103`, `footer.newsletter.consent`: "…from Don Piton…"
  3. `sections/footer-group.json:11`, `consent_text`: „…de la Don Piton…”. This is the live value and overrides the locale.
  4. `sections/dp-footer.liquid:275`, schema default for `consent_text`: same text.
- Indirect: `shop.name` appears in the copyright fallback, the logo alt text and the home link name (`header.home_label`). It shows whatever the store name is in the admin, so it is a founder input to set the store name to "don piton".
- Not customer-facing (admin only): `settings_schema.json` theme_info "Don Piton" and the `legal_company_name` placeholder "DON PITON S.R.L." (a registered legal name may be uppercase).
- Verified: read (grep).
- Fix: change "Don Piton" to "don piton" in all four places.

**CC-08 · P2 · `assets/dp-global.js:353` (orchestrator) — restoring a page from the back/forward cache refreshes only the count**
- What: `pageshow` with `persisted` calls `cart.get()`, which updates `[data-dp-cart-count]` but doesn't emit `dp:cart:change`. The drawer contents and the cart page stay as they were before.
- Scenario: the customer is on `/cart` with 2 items, opens a product, adds a third item, and taps Back. The header shows 3, but the cart page lines, subtotal and free-shipping line still show 2 items. Checking out from the page's form then posts the stale `updates[]`, which removes the newly added item.
- Verified: read.
- Fix: `window.addEventListener('pageshow', (e) => { if (e.persisted) cart.get().then((c) => changed(c, 'restore')).catch(() => {}); });`. Both cart components already re-render on `dp:cart:change`.

**CC-09 · P2 · footer withdrawal link falls back to a guessed URL — `dp-footer.liquid:12–15`, `dp-header.liquid:19–22`**
- What: when `settings.legal_withdrawal_url` is empty, the legally required "withdraw here" link points to `/pages/retragere`. If the founder creates the page with any other handle, the link on every page returns a 404.
- Scenario: the founder creates a page called "Retragere din contract", whose handle becomes `retragere-din-contract`, and doesn't fill the theme setting. Every footer withdrawal button leads to "page not found", breaking brief 9.3.
- Verified: read; rendered (the link resolves only because the sample data uses the `retragere` handle).
- Fix: keep the setting as the main source. Fall back through `pages['retragere']` and only use it when it exists (`pages['retragere'].url`); otherwise in the theme editor show the existing `footer.trader.editor_hint` style reminder. Add "Theme settings → Trader identity → Withdrawal page" to the founder inputs as P0.

**CC-10 · P2 · `assets/dp-chrome.js:308–326, 372–374` — predictive search has no loading or error state**
- What: while a request runs, only `aria-busy` is set on the dialog, and no CSS shows anything. On a network error or a 4xx/5xx (including 417 "Unsupported buyer locale" and 429), the code renders the "no results for X" message, which is false.
- Scenario: on a weak connection a customer types "geantă", the request fails, and they are told "Niciun rezultat pentru „geantă”". They conclude the store doesn't sell bags.
- Verified: read; docs (error responses) https://shopify.dev/docs/api/ajax/reference/predictive-search
- Fix: render a `.dp-search__empty` paragraph with `strings.loading` while `aria-busy` is set (only after about 300 ms, to avoid flicker). In the `catch` (non-Abort), render an error line plus the "view all results" link, which still works through the normal search page.
- New locale key (and a `DonPitonConfig.strings.searchError` in theme.liquid): `header.search.error`: ro „Sugestiile nu s-au încărcat. Apasă Enter pentru toate rezultatele.”, en "Suggestions didn't load. Press Enter to see all results."

### P3

**CC-11 · P3 · `dp-global.js` (orchestrator) — fetch helper gaps**
- `request()` has no timeout (brief 8.12: an `AbortController` timeout). A hung request leaves the line at `.is-loading` and the drawer `aria-busy` indefinitely.
- `cart.add` makes three requests: `add.js`, then `cart.js`, then the drawer's `?sections=`. Brief 8.7 asks for one `add.js` call with `sections: 'dp-cart-drawer'`.
- If `cart.get()` fails after a successful add, the product page shows an error for an item that was in fact added.
- Fix: add `signal: AbortSignal.timeout?.(15000)` (with a fallback controller), and pass `sections` in add and change, reusing the returned HTML in `DpCartDrawer.refresh`.

**CC-12 · P3 · Romanian setting values override the English locale**
- `footer-group.json` stores Romanian text for `withdrawal_label`, `consent_text`, `success_text`, `lead`, `newsletter_text` and the column headings. The Liquid uses `setting | default: locale`, so English visitors see the Romanian withdrawal button and consent sentence, with no `lang` attribute.
- `dp-main-cart.liquid:19` hard-codes `default: 'Coș'`.
- Fix: leave `withdrawal_label`, `consent_text` and `success_text` empty in `footer-group.json` so the existing locale keys (`footer.withdrawal`, `footer.newsletter.consent`, `footer.newsletter.success`) apply. Use `'cart.title' | t` as the heading fallback. Tell the founder that other text settings can be translated through Translate & Adapt.

**CC-13 · P3 · `dp-cart-drawer.liquid:101`, `dp-main-cart.liquid:95` — line-item property values printed unescaped**
- `{{ property.first }}` and `{{ property.last }}` come from the customer's request. Use `| escape`, and for the upload link `href="{{ property.last | escape }}"`.

**CC-14 · P3 · cart lines and empty state are incomplete against brief 8.7**
- The quantity input's name is only "Cantitate", without the product name. Use `'cart.quantity_for' | t: title: dp_title`, an existing key.
- The unit price (`item.unit_price_measurement`) is never shown.
- The empty state has no home-page link (brief: Runway, Vault and home). New key `cart.empty_home`: ro „Pagina principală”, en "Home".
- The drawer heading reads "Coș1" to screen readers, because whitespace is stripped before the count span. Add a space or a `.dp-sr` separator.
- Successful quantity changes are not announced. Use `DP().toast` with `cart.updated`: ro „Coșul a fost actualizat.”, en "Your bag has been updated."

**CC-15 · P3 · `dp-chrome.css:205` — inactive language code fails contrast on the light (Runway) header**
- `.dp-localization__lang` at `opacity: .55` gives #151413 on #fff ≈ 4.06:1 for 12 px text (computed). The dark scheme gives 6.2:1 and passes.
- Fix: `body[data-dp-scheme="light"] .dp-localization__lang { opacity: .62; }` (≈ 4.9:1), the same colour at the nearest compliant step.

**CC-16 · P3 · `dp-header.liquid:51–53` — visible label not in the accessible name (WCAG 2.5.3)**
- Romanian: the visible text is "Caută" but the name is "Deschide căutarea", so a voice-control user who says "click Caută" gets no match. English ("Search" / "Open search") is fine.
- Fix: ro `header.search.open` → „Caută – deschide căutarea”.

**CC-17 · P3 · `dp-header.liquid:27–32` — no banner landmark**
- `<dp-header>` contains no `<header>` element (brief 8.18 landmarks).
- Fix: change the bar `<div class="dp-header__bar">` to `<header class="dp-header__bar">`. No CSS change is needed, because the class selectors stay the same.

**CC-18 · P3 · `dp-chrome.css` — safe-area insets and scroll-lock shift**
- The fixed dark header (`:60`, `padding: 0 16px`), `.dp-menu__top`, `.dp-search` and the fixed announcement bar ignore `env(safe-area-inset-left/right/top)`. With `viewport-fit=cover`, a landscape iPhone puts the logo pill and the "Coș" pill under the notch.
- `lockScroll` pads only `<body>`. The `position: fixed` header bar, visible behind the drawer's blurred backdrop, widens by the scrollbar width, so the cart pill jumps right on desktop browsers with classic scrollbars. Headless Chrome has no scrollbar, so the jump couldn't be measured; this is from reading the code.
- Fix: `padding-left: max(16px, env(safe-area-inset-left)); padding-right: max(16px, env(safe-area-inset-right));` (32 px at ≥640), and `top: calc(var(--dp-ann-h, 0px) + env(safe-area-inset-top))` only for standalone mode. Add `html.dp-scroll-locked .dp-header--dark .dp-header__bar { padding-right: calc(<current> + var(--dp-scrollbar-w)); }`.

**CC-19 · P3 · `dp-chrome.css:434, 469, 745` — focus and active state lost in forced-colours mode**
- `.dp-search__input:focus-visible` and `.dp-newsletter__input:focus-visible` set `outline: none` and rely on box-shadow or a border-alpha change. The active predictive option is shown only by background and box-shadow. All three vanish in Windows high contrast.
- Fix (in the `@media (forced-colors: active)` block of dp-base.css, orchestrator): `.dp-search__form:focus-within, .dp-newsletter__row:focus-within { outline: 2px solid Highlight; } .dp-search__option.is-active { outline: 2px solid Highlight; }`.

**CC-20 · P3 · `dp-footer.liquid:44` — newsletter success and errors after the reload**
- The success `<p role="status" tabindex="-1">` is never focused. A `role` on content that is present at page load isn't announced, so a screen-reader user lands at the top of the page after subscribing. There is also no visible error when the required consent box is bypassed: the server accepts the form anyway, but the browser blocks the submit, so this is minor.
- Fix: in `dp-chrome.js`, on load, focus `.dp-newsletter__success, .dp-newsletter .dp-form-message--error` if present (`preventScroll: false`).

**CC-21 · P3 · `dp-footer.liquid:210` — empty `<p class="dp-footer__trader">` when every field is blank**
- Wrap it in `{% if %}`, checking any field or design mode.

**CC-22 · P3 · `dp-chrome.js:93, 271, 403` — handlers double up if an element is reconnected**
- `this.addEventListener('click', …)` and the search `input`/`keydown` listeners are never removed in `disconnectedCallback`, and they are re-bound to fresh functions in `connectedCallback`. Moving the element (an editor reorder of the header group) runs two predictive queries per keystroke.
- Fix: guard with `if (this.dataset.dpReady) return;` for the element-scoped listeners, or remove them in `disconnectedCallback`.

**CC-23 · P3 · `dp-chrome.js:705` — Customer Privacy API version**
- `loadFeatures([{ name: 'consent-tracking-api', version: '0.1' }])`. The current docs load version `'1.0'`, and the reopen method is `privacyBanner.showPreferences()`, which the code already tries.
- Fix: use `'1.0'`. Also call `syncCookieButtons()` on `window` `load`, so a banner script that loads after the 9 s poll still reveals the button.
- Docs: https://shopify.dev/docs/api/customer-privacy

**CC-24 · P3 · `dp-localization.liquid:44` — country select submits on change (WCAG 3.2.2)**
- With keyboard arrows in some browsers, the first arrow press reloads the page.
- The `<noscript>` button exists. Prefer keeping the apply button visible: show it with `.js` removed, or auto-submit only on `pointer` change.

**CC-25 · P3 · `html.js .dp-cart-page__update { display: none; }` (dp-chrome.css:725)**
- The inline script in `theme.liquid` sets `js` before `dp-chrome.js` loads. If that file fails to load, the update button stays hidden. Checkout still posts `updates[]`, so this is not a dead end.
- Fix: key the rule on a class that `dp-chrome.js` sets (for example, `html.dp-chrome-ready`).

---

## 3. Verified sound

- **Fullscreen menu as a modal** (rendered, 1280 px): Enter on "Meniu" opens it, sets `aria-expanded="true"`, focuses the close button, and makes `<main>` and the other body children `inert`. Forty Tab presses stayed inside the menu. Escape closes it, restores `inert` and returns focus to the trigger. The scroll-lock class is applied. The reduced-motion CSS shows items without animation; the scramble is skipped when reduced motion is on.
- **Search overlay** (rendered): opens with focus in the input; combobox `aria-expanded` and `aria-controls` toggle; ArrowDown sets `aria-activedescendant`. The live region announces "Rezultate: 3". Escape and a backdrop click close it, and focus returns to the trigger. The debounce is 200 ms, `AbortController` cancels the previous request, `q` is trimmed and run through `encodeURIComponent`, and the query includes `resources[type]=product,collection,page,article`, `limit`, `limit_scope=each` and `unavailable_products=last` (read). Titles and the search term are escaped: `<img src=x onerror=…> & "q"` rendered as text (rendered). With `predictive_search` off, the role is removed and the form posts normally; the header trigger is a real link to `routes.search_url`, so search works without JavaScript (read, rendered no-JS).
- **Drawer modal behaviour apart from initial focus** (rendered): the backdrop click and Escape close it, the page behind is `inert`, Tab is trapped (cycles close → title → steppers → remove → checkout → view cart), and focus returns to the header cart link when opened from there. It is a bottom sheet at 320–390 px with no horizontal overflow, and the footer respects `safe-area-inset-bottom`.
- **Cart Ajax** (rendered and read): changes are keyed by `item.key` (`data-line-key`); `quantity: 0` removes a line. Four fast "+" taps were debounced into one change and gave quantity 5. Remove on the last line re-renders the empty state and moves focus to the cart page H1. The header count and the `.dp-sr` label update ("Coș, articole: 1"). Errors show `description`/`message` through the toast and re-render the server state, which restores the previous quantity. A quantity capped by stock triggers the `cart.errors.quantity` toast. URLs come from `DonPitonConfig.routes`, which are locale-aware (`routes.cart_change_url` and others). The bfcache listener exists, though partial (CC-08). There are no `unload` listeners and no storage access in either file.
- **Cart page without JavaScript** (read, rendered no-JS markup): `<form action="{{ routes.cart_url }}" method="post">` with `updates[]` inputs, `<button name="update">`, `item.url_to_remove` links, `name="note"` and `<button type="submit" name="checkout">`. The update button is visible when JavaScript is off. A raw `<form>` is equivalent to `{% form 'cart', cart %}` here.
- **Free-shipping message** (read): shown only when `cart.currency.iso_code == shop.currency` and the threshold is above 0. It compares `cart.total_price` with the threshold × 100 in the same currency and caps the percentage at 100. The message is hidden for other presentment currencies, which is acceptable under brief 8.7.
- **Line display** (read, rendered): "Default Title" is hidden via `has_only_default_variant`; properties starting with `_` are hidden; original and final line prices and line-level discounts are shown; cart-level discounts and the subtotal are shown. The stepper and remove names include the product title. The material line comes from `donpiton.leather_type` only, which is consistent with the product page's honesty rule.
- **Footer legal block** (rendered no-JS and read):
  - A permanent withdrawal link appears in the Legal column and as a button on every page, and in the menu.
  - The ANPC SAL link goes to `https://reclamatiisal.anpc.ro/`: as a 250 × 50 image with alt text when uploaded, otherwise as a text badge. There is no ODR/SOL link anywhere in the theme (grep).
  - The policy list uses `shop.policies`, which lists only published policies.
  - The company name, CUI, Reg. Com., address, email and phone are each printed only when set, with an editor-only reminder.
  - Copyright uses `'now' | date: '%Y'` and the company name or shop name.
  - The newsletter uses `{% form 'customer' %}` with `contact[email]`, `contact[tags]=newsletter` and an unticked, required consent checkbox with a privacy-policy link (shown only when that policy exists). Errors are linked through `aria-describedby`.
  - The cookie-preferences item is `hidden` until a reopen API exists.
  - Payment icons come from `shop.enabled_payment_types` via `payment_type_svg_tag`.
- **Localization** (read): uses `{% form 'localization' %}`, is hidden when there is one language and one country, has a `lang` attribute and endonym on each button, and offers a `<noscript>` apply button for country. The field name is the bug in CC-01.
- **Header over anchors and focus** (rendered, 390 px FAQ page): `scroll-padding-top` is `calc(var(--dp-header-h) + 16px)` = 96 px. Shift-Tabbing through 40 elements upward found none hidden under the fixed header.
- **Announcement bar** (read): outputs nothing on the storefront when empty; the text and label are escaped.
- **Money formatting** (read): `formatMoney` supports all six placeholders the brief lists, plus the space-separator variants, and strips HTML from the format.
- **Overflow** (rendered, 320 px): home, contact, product and drawer have no horizontal overflow. The 331 px overflow on `/collections/runway/` comes from `.rw__model`/`.rw__shadow` in the Runway lane, not from the chrome.

## 4. Could not verify

- **Real Shopify behaviour**: the store is unreachable. Race conditions (CC-03), `change.js` 422 bodies, and section rendering were checked against the code and docs only. The shim answers cart calls synchronously.
- **Predictive search JSON `price` format**: `formatMoney` treats strings containing "." as major units and strings without "." as cents. The docs page with the product object shape could not be fetched (the permission request for https://shopify.dev/docs/api/ajax/reference/predictive-search timed out). If Shopify returns whole-number strings without decimals, prices would show 100× too small. Check on a live preview theme.
- **Whether `window.privacyBanner` is present on an Online Store theme** with Shopify's banner enabled, and how soon after load.
- **Scroll-lock layout jump**: headless Chrome has no classic scrollbar (CC-18 is from reading the code).
- **The `shop.name` value**, which affects brand spelling in alt text and copyright.
- **Double opt-in for marketing emails**: a store setting; list it as a founder input.

## 5. Proposals (not to build without approval)

- Desktop dropdowns for menu children on the light Runway header. The design currently shows top-level links only.
- Shopify's newer customer-account web component in place of a plain account link, if it fits the existing pill without a design change.

---

## Build phase — what was done

### Status of each finding
- **CC-01 fixed.** The language buttons now post `language_code`.
- **CC-02 fixed (my part).**
  - The drawer focuses its real close button (`button[data-dp-drawer-close]`). After an add it focuses the heading (`#DpCartDrawerTitle`, `tabindex="-1"`).
  - On close, focus returns to the element that had it. If that element was `<body>` or a disabled control, focus goes to `detail.opener` instead.
  - The header cart link passes itself as the opener.
- **CC-03, CC-08, CC-11:** orchestrator. The drawer and cart page use the `sections` HTML from `dp:cart:change` and fetch only when it is missing. The cart page registers its section id in `DonPiton.cart.sections`.
- **CC-04, CC-07:** done by the orchestrator. I also emptied `consent_text`, `success_text` and `withdrawal_label` in `footer-group.json` and removed their schema defaults, so the translated locale strings apply.
- **CC-05 fixed.** An account link appears in the header (from 750 px up) and in the menu's utility column on phones, only when `shop.customer_accounts_enabled`. It goes to `routes.account_url` or `routes.account_login_url`. The English `header.account.login` is now "Log in to your account" so the accessible name contains the visible word "Account".
- **CC-06 fixed.** The tax note follows `cart.taxes_included` and links to the shipping policy when it exists.
- **CC-09 fixed.** The withdrawal link uses the setting, otherwise `pages['retragere']` only if that page exists. If neither exists the link is hidden and the theme editor shows a reminder (new key `footer.withdrawal_editor_hint`).
- **CC-10 fixed.** Predictive search shows a loading line after 300 ms (or dims existing results). A failed request shows a distinct error message plus "view all results".
- **CC-12 fixed.**
  - Cart page heading falls back to `'cart.title' | t`; `cart.json` heading emptied; footer legal texts come from the locales.
  - `cart.items_count` and `header.cart.label` now use `count`.
- **CC-13 fixed.** Property names, values and links are escaped.
- **CC-14 fixed.**
  - Quantity input names include the product.
  - The unit price is shown when present.
  - "Home" link added to both empty states.
  - Drawer heading reads "Coș, N produse" to screen readers (the visible count is `aria-hidden`).
  - Quantity changes are announced with `cart.updated`.
- **CC-15 fixed.** Inactive language buttons on the light header use opacity .62 (≈ 5.1:1).
- **CC-16:** done through the orchestrator's locale change.
- **CC-17 fixed.** The bar is a `<header>` element.
- **CC-18 fixed.** Safe-area insets added on the dark header bar, menu top and body, search overlay and fixed announcement bar. When scrolling is locked, the fixed bar is offset by `--dp-scrollbar-w`.
- **CC-19 fixed** in a `forced-colors` block in `dp-chrome.css`: search and newsletter rows, active option, cart and logo pills, stepper, free-shipping bar, drawer and search panels.
- **CC-20 fixed.** After posting, focus goes to the newsletter confirmation, or to the email field on error.
- **CC-21 fixed.** The trader line is not rendered when every field is empty (except in the editor).
- **CC-22 fixed.** Element-scoped listeners are bound once, so reconnecting doesn't double them.
- **CC-23 fixed.** `privacyBanner.showPreferences()` is tried first, the API version is `'1.0'`, and the button re-checks on `window` load.
- **CC-24 fixed as decided.**
  - A pointer change submits the country.
  - A keyboard change reveals the existing "Update" button.
  - Without JavaScript the button is always shown.
- **CC-25 fixed.** Fallback buttons are hidden only under `html.dp-chrome-ready`, a class that `dp-chrome.js` sets.

### Customer-visible changes
- The RO/EN switch now actually changes the language.
- An "Account" link appears in the header when customer accounts are on.
- After adding to cart, keyboard and screen-reader users land on the cart heading; Escape returns them to the Add button.
- The cart says "VAT included" only when the store's tax settings include VAT, and links "shipping" to the shipping policy.
- The empty cart offers a "Home" link.
- A short "cart updated" message is announced after a quantity change.
- Search shows "Loading…" on slow connections and a clear error when suggestions fail (not "no results").
- English visitors see the English withdrawal button, consent sentence and newsletter confirmation.
- The withdrawal link disappears, rather than leading to a 404, if no withdrawal page exists.
- On landscape iPhones the header pills stay clear of the notch.
- The header no longer shifts sideways when the menu or cart opens on desktops with scrollbars.
- With the keyboard, the country list no longer reloads the page on every arrow press.

### Shared files
- No changes needed.
- Print: every chrome component sits inside the header group, the footer group or `dp-cart-drawer`.
- Optional: remove the unused `freeShippingThreshold`, `currency` and `shopCurrency` from `DonPitonConfig`.

### Renderer
- No changes. For one test I built a copy in `/tmp/chrome-exp` with English locales and `customer_accounts_enabled: True`.
- Known preview gap: the shim pre-renders the drawer with a fixed plural form, so it can show "1 produse" / "1 items". Real Shopify renders per request.

### Testing
- Playwright with Chrome on the preview build in `/tmp/chrome-site`, at 320, 390 and 1440 px. Covered:
  - Reduced motion.
  - JavaScript off.
  - Forced colours.
  - Keyboard: menu, search, drawer add/Escape/backdrop, steppers, remove.
  - Cart page section registration.
  - Simulated `sections` reuse (no extra fetch).
  - Search loading and error.
  - Country select behaviour (pointer vs keyboard).
  - Reconnect without doubled handlers.
  - Header overlap of focused elements.
  - English strings and the account link (experiment build).
- Results: console clean, `node --check` ok, `check_theme` has no errors in lane files.
- Not testable: real Shopify, the newsletter success state (the shim doesn't post customer forms), a multi-country selector, and the scrollbar shift (headless Chrome has no scrollbar).
