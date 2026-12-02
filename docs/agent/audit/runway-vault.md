# Audit — lane `runway-vault` (the Runway and the Vault catalogues)

Auditor: read-only lane audit, 30 Nov 2026. Port 8813. All "rendered" checks used the static preview (`/home/claude/donpiton-site`) in Playwright Chrome with external hosts blocked, so no product photo, cut-out or film loaded. The Runway therefore shows its SVG silhouettes, and the Vault runs in image-sequence mode with empty images. Test scripts are in `/tmp/runway-vault/` (t1–t7). Both experiences are founder-approved: every fix below keeps the look and the concept.

## 1. File inventory

| File | Status | Reason |
|---|---|---|
| `sections/dp-runway.liquid` | Needs completion | Without JavaScript only look 1 can be reached (RV-05). The bundle count and the "0 lei" total are wrong when pieces are sold out (RV-07). Single-variant pieces still force a picker (RV-06). Some labels are escaped twice (RV-15). |
| `assets/dp-runway.css` | Needs completion | No `forced-colors` rules: the selected size and the button edges disappear (RV-10). |
| `assets/dp-runway.js` | Needs completion | Autoplay drops keyboard focus, and phones have no way to pause it (RV-01, RV-02). Failures do not show in the toast and the cart is not re-read (RV-08). The cursor stays on with reduced motion (RV-11). |
| `templates/collection.runway.json` | Needs completion (founder input) | None of the six looks has a product. On real Shopify every look is skipped, so the Runway (and the page's only `<h1>`) does not render at all (RV-18). |
| `sections/dp-vault.liquid` | Needs completion | "Add to cart" can add an unnamed variant (RV-34). Long words have no fallback size (RV-31). Edge states are missing (RV-40). |
| `assets/dp-vault.css` | Needs completion | Phone overlaps at 320 px and in landscape (RV-30). The custom cursor hides the system cursor on the whole page (RV-35). Text over the film has no scrim (RV-38). |
| `assets/dp-vault.js` | Needs completion | Keyboard activation in the grid strands focus (RV-32). Add to cart drops focus (RV-33). No keyboard way to turn the piece (RV-36). Media prefetch on phones is heavy (RV-37). |
| `templates/collection.vault.json` | Sound | — |

## 2. Findings

### Runway

**RV-01 · P1 · `assets/dp-runway.css:602`, `assets/dp-runway.js:267,681`: autoplay cannot be paused on phones (WCAG 2.2.2)**
On screens 749 px wide or less, `.rw__controls { display: none }` hides the play/pause button together with prev/next and the ticks. Autoplay is on by default (`collection.runway.json`, `autoplay: true`, 5 s) and keeps moving to the next look as long as the section is visible. On a phone the only thing that stops it is tapping something inside the panel (`engage()`). Swiping the stage does not engage it.
*Scenario:* a shopper on an iPhone reads look 1. Every 5 s the figure walks off and the panel swaps to another look, with no visible way to stop it.
*Verified:* rendered at 390×844 with touch: index 0 became 2 after 11 s; `.rw__controls` computed `display: none`.
*Fix:* show the existing `.rw__auto` button on phones (for example absolutely positioned at the right end of `.rw__walk`, same 44×44 `.rw__icon` styles, `pointer-events: auto`). Also call `this.engage()` in `endDrag()` once a drag has really happened, so a swipe stops autoplay as well. No new strings: it reuses `runway.autoplay`.

**RV-02 · P1 · `assets/dp-runway.js:599-649,681`: autoplay steals keyboard focus and keeps announcing**
`onTimer` ignores keyboard focus. When it moves on, `setIndex` sets `hidden` on the panel and on the hero that contain the focused element.
*Scenario:* a keyboard user tabs to "Jachetă din piele de piton" in the panel. 5 s later the panel is hidden and focus falls to `<body>`, so the next Tab starts again from the top of the page. The same happens on the "Vezi look-ul" button: the hero is `visibility: hidden` whenever the ring moves, so the button cannot even be focused during the 1 s transition, and in the first test Enter did nothing. Screen-reader users also hear "Look 2: Piton de oraș…" from the `aria-live` region every 5 s.
*Verified:* rendered. `document.activeElement` was `BODY` after 6.5 s and the live text was "Look 2: Piton de oraș".
*Fix:* add `focusin`/`focusout` listeners on the section (and on the sheet host) that set `this.focusInside`, and add `!this.focusInside` to the guard in `onTimer`. This is the same pattern as `panelHover`. While `this.playing` is true, set `aria-live="off"` on `[data-rw-live]` and switch it back to `polite` in `play(false)`; this is the WAI carousel pattern.

**RV-03 · P2 · `sections/dp-runway.liquid:413-420`, `assets/dp-runway.js:1253-1275`: View-look popup focus handling**
On close, focus goes to the stage, not back to the "Vezi look-ul" button that opened the popup. The pins come before the close button in the DOM, so Tab order runs against the visual order (Shift+Tab from close reaches pins 3, 2, 1). The hint "Atinge un punct pentru a vedea piesa" ("tap a dot…") also appears on desktop.
*Verified:* rendered (keyboard sequence).
*Fix:* store the opener in `openLb()` and focus it in `closeLb()` if it is still visible, falling back to the stage. Move `.rw__lb-top` before `.rw__lb-stage` in the markup; the CSS already positions both absolutely. Optional new key `runway.hint_pointer`: „Alege un punct pentru a vedea piesa” / "Select a dot to see the piece", used when `(hover: hover)`.

**RV-04 · P3 · `assets/dp-runway.js:823,882-893`: activating a pin gives no feedback that is not visual**
Enter on a pin only adds `.is-hot` to the matching card. Focus and announcements do not change.
*Verified:* rendered (pin 2 made the "Curea de ceas" card hot, focus stayed on the pin).
*Fix:* after `hot(n, true)` from a keyboard activation (`e.detail === 0`), move focus to that card's `.rw__name` link.

**RV-05 · P2 · `sections/dp-runway.liquid:275`, `assets/dp-runway.css:92`: without JavaScript only look 1 can be reached**
Panels 2–n carry the `hidden` attribute, and the actors and controls do nothing without JS. With JavaScript off, 3 of the 18 product links are visible. The pieces of the other looks are not necessarily in the collection grid below, because looks pick products from anywhere. The "+" buttons, the bundle CTA, prev/next and the ticks show but do nothing.
*Verified:* rendered with `java_script_enabled=False` (3 visible of 18 `.rw__name` links). Screenshot: `/tmp/runway-vault/shots/desk-runway-nojs.png`.
*Fix:* render every panel without `hidden`. In CSS, hide the non-current panels only under `runway-section.rw--js` (the JS already toggles `hidden`; leave that, and add the first-paint rule `runway-section.rw--js .rw__look-panel:not(.is-in) { display: none }`). Without JS, stack the panels in the panel column with `overflow: auto`. Also add `runway-section:not(.rw--js) :is(.rw__controls, .rw__add, .rw__bundle) { display: none }` so no dead controls remain. The product links stay, and those lead to buyable product pages.

**RV-06 · P2 · `sections/dp-runway.liquid:167,181`, `assets/dp-runway.js:957-962,1166-1184`: "Adaugă tot look-ul" forces a picker for products with only one choice, and calls every option "mărime"**
`direct` is `has_only_default_variant`, so a product with one non-default variant (the sample jacket: Culoare = "Verde petrol") is never ready. `isReady` also needs `data-touched`. Clicking the CTA on look 1 adds nothing, opens three pickers and shows "Alege mărimea pentru: Jachetă din piele de piton, Curea de ceas, Port-card LZRD", even though every option there is a colour.
*Verified:* rendered (message text above; no cart request).
*Fix:* `assign direct = false; if pp.variants.size == 1 … direct = true`. Then `data-variant-id` is set and no picker is rendered for one-variant products. Change the wording to cover any option (existing interface text, allowed by 4.2):
- `runway.choose`: ro „Alege varianta pentru: [items]” / en "Choose an option for: [items]"
- `runway.close_picker`: ro „Închide alegerea variantei” / en "Close option selection"

**RV-07 · P2 · `sections/dp-runway.liquid:123,170-173,234-244,291,296`: the bundle count and total disagree when pieces are sold out**
`pieces_text` counts every piece, but `total` adds up only available pieces. A look with 3 pieces, one sold out, says "3 piese · TVA inclus" next to the price of 2 pieces. When every piece is sold out, the desktop panel shows "Completează look-ul … **0 lei**".
*Verified:* read (the sample data has no sold-out variant).
*Fix:* keep the panel label at `piece_count`. In the bundle note use `'runway.pieces' | t: count: avail_count`. When `avail_count == 0`, do not render `.rw__bundle-row` (keep the disabled "Stoc epuizat" CTA).

**RV-08 · P2 · `assets/dp-runway.js:1135-1137`: add failures do not use the toast, and the cart is not re-read**
On failure `addCards` writes `err.message` only into the panel's `[data-rw-msg]`; brief 8.12 asks for the toast. On the phone layout the message sits below the CTA and is easy to miss. For a bundle (one `/cart/add.js` call with several `items`) the Shopify docs do not say whether the other items are added when one returns 422. The theme then neither refreshes the header count nor marks the pieces that did get in. A retry could add duplicates.
*Verified:* rendered (with `DonPiton.cart.add` stubbed to reject: the panel message showed and the toast stayed empty; buttons and spinners recovered, none stuck). Docs: https://shopify.dev/docs/api/ajax/reference/cart (422 responses; partial behaviour not documented).
*Fix:* in `catch`, call `DP().toast(msg)` as well, and run `DP().cart.get()`. Compare the returned lines with the requested variant ids and `markAdded` the cards whose variant now has a larger quantity than before the request (read `DonPiton.cart.state` before adding). No new strings.

**RV-09 · P2 · `assets/dp-runway.js:927-934`, `sections/dp-runway.liquid:220`: screen readers are not told which sizes are unavailable**
`.is-unavailable` only dims the pill and draws a diagonal line. The radio stays enabled and its name is just "M".
*Verified:* rendered (forced one variant unavailable: pill class set, `aria-*` unchanged, confirm turned into a disabled "Stoc epuizat").
*Fix:* put `<span class="rw__sr" data-rw-na hidden>, {{ 'runway.option_unavailable' | t }}</span>` inside `.rw__pill-label` and toggle its `hidden` together with the class. New key `runway.option_unavailable`: ro „indisponibil” / en "unavailable".

**RV-10 · P2 · `assets/dp-runway.css` (no `forced-colors` block): Windows high-contrast mode loses state and edges**
The selected size uses `background-color` only, so it looks exactly like the others. `.rw__confirm` and `.rw__cta` have no border and read as plain text. The stage focus indicator is an inset `box-shadow`, which is removed.
*Verified:* rendered with `forced_colors="active"` (checked pill: white background, black text, the same as unchecked). Screenshot `/tmp/runway-vault/shots/runway-forced-picker.png`.
*Fix:*
```css
@media (forced-colors: active) {
  .rw__pill input:checked + .rw__pill-label { outline: 2px solid Highlight; outline-offset: 2px; }
  .rw__confirm, .rw__cta, .rw__lb-close { border: 1px solid ButtonText; }
  .rw__stage:focus-visible { outline: 2px solid Highlight; outline-offset: -2px; }
  .rw__cursor { display: none; }
}
```
together with RV-11.

**RV-11 · P2 · `assets/dp-runway.js:1278-1294`, `assets/dp-runway.css:234`: the custom Runway cursor stays on with reduced motion and in forced colours**
`initCursor` only checks for a fine pointer. With `reduced_motion="reduce"` the stage still has `cursor: none !important` and shows the ring.
*Verified:* rendered (RM context: `cursor: none`, `this.cursor` set).
*Fix:* return early (and remove `[data-rw-cursor]`) when `this.rm` is true or `matchMedia('(forced-colors: active)').matches`.

**RV-12 · P3 · `assets/dp-runway.js:585-597`: four extra Tab stops on the queue figures, in DOM order rather than visual order**
On desktop, Tab passes the stage, then "Look 2, 3, 5, 6" (`.rw__hit`), then the zoom button, prev, six ticks, play and next. The ticks already cover the same action.
*Verified:* rendered (tab list).
*Fix:* when `!this.phone`, keep `s.hit.tabIndex = -1`, because the ticks cover it. On phones the hits are the only non-drag way to change looks, so keep them there.

**RV-13 · P2 · `sections/dp-runway.liquid:500-501,236-242,295,291`: the "bundle discount" setting shows a reduction that no data backs (truthfulness 3.4, Omnibus)**
Any value above 0 prints a struck-through "full" total, a lower total and „Ia toate cele N piese și economisești X%”. None of it comes from a real Shopify discount, and the theme cannot check that one exists. The default is 0 and the setting's info text warns, but one slider move makes a price-reduction claim.
*Verified:* read.
*Fix:* keep the default at 0 and add a founder-inputs note. Better: remove the strikethrough and "economisești" output and keep only the plain total (listed as a proposal, because removing a setting is a feature change).

**RV-14 · P3 · `assets/dp-runway.js:99`, `assets/dp-vault.js:237`: reduced motion is read once**
Brief 8.12 asks for live listening. `DonPiton.reducedMotion` is already a live getter (`dp-global.js:368`).
*Fix:* listen to `matchMedia('(prefers-reduced-motion: reduce)')` `change` (with `this.ac.signal` in the Runway and `this.on()` in the Vault). On change: Runway `this.rm = …; if (this.rm) this.play(false)`, and remove the cursor; Vault: add `is-static` and stop the scrub.

**RV-15 · P3 · `sections/dp-runway.liquid:197,198,262,304,327,366-372`: labels escaped twice**
`'…' | t: title: pp.title | escape`. Shopify already escapes translated output (docs: https://shopify.dev/docs/storefronts/themes/architecture/locales/storefront-locale-files, "Translated content is escaped by default"). A title with `&` becomes "&amp;" in the accessible name.
*Fix:* drop the trailing `| escape` after `t` in attributes. Keep it on raw values (`look_name | escape`) that are not passed through `t`.

**RV-16 · P3 · `assets/dp-runway.js` (no `dp:cart:change` listener): stale "added" state**
After a shopper removes a piece in the cart drawer, the Runway still shows ✓ and "Tot look-ul e în coș".
*Fix:* listen to `dp:cart:change` on `document` (with `this.ac.signal`). For every `.is-added` card whose variant is no longer in `detail.cart.items`, remove `is-added`, `aria-disabled` and the panel's `is-complete`.

**RV-17 · P3 · `sections/dp-runway.liquid:132,256`, `assets/dp-runway.js:1332-1365`: all cut-outs load eagerly, and each is downloaded twice**
Every look's cut-out is `loading="eager"`, both in the actor and in the hero. `detectFeet()` then fetches each 640 px cut-out again with `crossOrigin = 'anonymous'`, which is a separate cache entry from the non-CORS `<img>`. With 6 transparent PNG cut-outs that is roughly 12 image downloads competing with the LCP on 4G. Blur filters (up to 12 bodies) are repainted on every animation frame.
*Verified:* read. A lab frame test (headless Chrome, CPU ×4, SVG silhouettes, not a real device) gave a median of 16.7 ms on the phone layout and 33 ms on the desktop ring.
*Fix:* eager only for looks 0, 1 and n−1 (the ones visible at rest); `lazy` for the rest. Add `crossorigin="anonymous"` to the hero and actor `<img>` so the probe reuses the same response. On phones, round the blur to 0.5 px steps so `put()` writes `filter` less often (it already skips unchanged values).

**RV-18 · P2 · `templates/collection.runway.json:6-41`, `sections/dp-runway.liquid:56,64-67`: on the live store the Runway renders nothing and the page has no `<h1>`**
The template's six looks have no products, so on the storefront `rw_n == 0`. The section prints nothing, and `dp-main-collection` has `show_header: false`, so the page has no title or `<h1>` until the founder fills the looks. The default subtitle „Șase ținute…” is wrong whenever there are not exactly six looks.
*Verified:* read (the preview injects products through `TEMPLATE_OVERRIDES`).
*Fix:* when `rw_n == 0` and not in design mode, still render `<h1 class="rw__title">{{ rw_title }}</h1>` inside a minimal `.rw__head` wrapper, or tell the founder to fill the looks before launch (founder input: Theme editor → Runway collection → each Look → Piece 1–4).

**RV-19 · P3 · `assets/dp-runway.js:36-44`: money in JavaScript under other currencies**
`DonPiton.formatMoney` formats every amount with `shop.money_format` (RON, "lei"). With Shopify Markets and another presentment currency, the server-rendered prices and the JavaScript-updated prices would differ.
*Fix:* when `cart.currency.iso_code` differs from `shop.currency`, pass the format `{{ cart.currency.iso_code }}`-specific `money_with_currency` through a `data-money-format` attribute. Low priority while the store sells only in RON.

### Vault

**RV-30 · P2 · `assets/dp-vault.css:268-310`: phone layout overlaps at 320 px and with longer copy (the change made an hour ago)**
- At 320×568 with ordinary data, the two-line hint row ("Trage ← → pentru a roti" / "Toate piesele ↓", 476–532 px) overlaps the bottom of the intro (to 488 px). The "Vezi piesa" underline runs through "Trage". Screenshot `shots/vault-320x568-norm.png`.
- With realistic longer copy (2-line blurb, the Omnibus line from `dp-price`, the "Adaugă în coș" button), the bottom-anchored intro grows upward into the right giant word at 320×568 and at 667×375 (landscape). Screenshot `shots/vault-320x568-long.png`.
- 360×740, 390×844 and 430×932 are clean with both normal and long copy, with no horizontal page overflow at any width.
- 844×390 landscape uses the desktop layout. The 540 px minimum height puts "Vezi piesa" and the controls below the fold, but nothing overlaps.

*Verified:* rendered (bounding-box overlap test, `t6.py`).
*Fix (phone block only):* anchor the intro to the film edge instead of the bottom, `.dpv-intro { top: calc(60% + .75rem); bottom: auto; }`, so it grows downward into the free band. Add `@media (max-width: 374px) { .dpv-stage { min-height: 660px } }` so the hint, now on two lines, has room. Check again at 320/360/390/430 and in landscape.

**RV-31 · P2 · `sections/dp-vault.liquid:96-97`, `assets/dp-vault.css:108-115,283`: long words clip on phones and cover the copy on desktop**
`.dpv-headline` is `white-space: nowrap` with a fixed `clamp()`. With a 19-character word, the left word runs to x=340 on a 320 px screen and the right word starts at −20 px. On desktop (1024 and 1440) the right word covers the blurb and price ("TVA inclus" is hidden under "Accesoriilor-unisex"). The fallback takes the last word of the product title, so a title like "Geantă crossbody-pochette" triggers this without any founder action.
*Verified:* rendered (`shots/vault-longword-1024.png`).
*Fix:* in Liquid print `style="--dpv-len: {{ word_left | size }}"` on each `.dpv-headline` (and the same for the right word). In CSS use `font-size: min(clamp(56px, 10.5vw, 190px), calc((100vw - 6vw) / (var(--dpv-len, 8) * .56)))` and the phone equivalent `min(clamp(44px, 15vw, 76px), calc((100vw - 2.5rem) / (var(--dpv-len, 8) * .56)))`. Normal words keep exactly today's size.

**RV-32 · P2 · `assets/dp-vault.js:628-644`: Enter on a grid product link does not open the product and leaves focus off-screen**
With `grid_selects_scene` on (the default), keyboard activation is intercepted like a click. The page scrolls up to the stage while focus stays on the grid link at y≈1700. A screen-reader user activating a product link expects the product page.
*Verified:* rendered (URL stayed on the collection, `scrollY` 0, focus still on `.dp-pcard__link`).
*Fix:* do not intercept when `e.detail === 0` (keyboard or assistive-technology activation); let the link navigate. Pointer clicks keep today's behaviour.

**RV-33 · P2 · `assets/dp-vault.js:647-666`: Vault "Adaugă în coș" drops focus, and success is silent when the drawer is off**
`btn.disabled = true` while the button has focus sends focus to `<body>`. On failure the toast shows (good) and the button recovers after 1.6 s (good). When `open_cart_after_add` is off, success only changes the button text, which is not announced.
*Verified:* rendered (failure stub: focus became `BODY`, toast „Portofel bifold este epuizat.”, button re-enabled after 1.6 s).
*Fix:* use a busy flag plus `aria-disabled="true"` instead of `disabled`. On success without the drawer, call `dp.toast(this.strings.added)`.

**RV-34 · P2 · `sections/dp-vault.liquid:139,165-167`: the button can add a variant the shopper never chose**
The condition is "exactly one *available* variant". For a bag with four colours, three of them sold out, the button adds the last colour without naming it, while the poster may show another colour.
*Verified:* read.
*Fix:* show the button only when `product.has_only_default_variant` (or `product.variants.size == 1`). Otherwise keep only "Vezi piesa". Alternatively name the variant with the new key `vault.add_variant`: ro „Adaugă în coș — {{ variant }}” / en "Add to cart — {{ variant }}".

**RV-35 · P2 · `assets/dp-vault.css:399-410`, `assets/dp-vault.js:378-383,409-413`: the custom cursor hides the system cursor on the whole page**
`html.dpv-cursor-on, body, a, button…{cursor:none}` applies to the header, menu, grid, footer and the cart drawer, not only the stage. The 6 px dot uses `mix-blend-mode: difference`, which disappears over mid-grey (about 3.4:1 at best). In forced-colours mode it can be lost entirely. Before the first mouse move after load, no cursor is visible at all. It is correctly off for touch and reduced motion.
*Verified:* rendered (`cursor: none` on body and on the header cart link while on the Vault; RM: no cursor class).
*Fix:* scope the rule to `html.dpv-cursor-on .dpv-stage, html.dpv-cursor-on .dpv-stage *`. In `onPointer`, call `this.cursor.show(onStage)` instead of `show(true)`, so the dot and ring appear only over the stage, where the design uses them. Add `@media (forced-colors: active) { .dpv-cursor-dot, .dpv-cursor-ring { display: none } }` and skip `initCursor` in that mode.

**RV-36 · P2 · `assets/dp-vault.js:402-444,616-625`: the piece cannot be turned by keyboard or by a single tap (WCAG 2.1.1, 2.5.7)**
Turning happens only through mouse position or a horizontal touch drag. The arrow keys change scenes; there is no key or tap to turn.
*Verified:* read and rendered (arrow keys changed `cur`; nothing changed `target`).
*Fix:* in `onKey`, handle `Shift+ArrowLeft/Right` as `this.target = clamp(-1, 1, this.target ∓ 0.25); this.kick()`. This needs no new visible control. Mention it in the screen-reader-only part of the hint. New key `vault.turn_keys`: ro „Shift + săgețile stânga/dreapta rotesc piesa” / en "Shift + left/right arrows turn the piece", rendered as `<span class="dpv-sr">` inside `.dpv-hint`. The product page gallery is the non-drag alternative for the views; say so in the report.

**RV-37 · P2 · `assets/dp-vault.js:105-139,140-163,573-585`, `sections/dp-vault.liquid:142`: heavy prefetch on phones**
The current scene plus two neighbours are fetched as whole blobs (video), or as up to 8 × 1400 px images each (image-sequence fallback). On a 390 px phone the page made 25 external image requests at load, before any interaction (with no video metafields set). With videos, three full films sit in memory as blobs. Only `Save-Data` is respected; `effectiveType` and the pointer type are not.
*Verified:* rendered (request count; files were blocked, so sizes are unknown).
*Fix:* when `(pointer: coarse)` matches or `navigator.connection.effectiveType` is `2g`/`3g`, skip `preloadNeighbours()` and start loading the current scene's video or sequence only after the first horizontal touch (or after the stage has been visible for about 2 s). Print sequence images with `image_url: width: 900` on phones (a second `data-images-sm` attribute). The poster already covers the first view.

**RV-38 · P2 · `assets/dp-vault.css:79-86,117-134`: text over the film may be unreadable**
On desktop the blurb (`rgba(255,255,255,.75)`), price and links sit at top 44% over the film, where the vignette is transparent. The giant words are pure white over the film on every layout. Over a light product (cream #e8dcc8) the computed ratios are 1.26:1 for the blurb and 1.35:1 for the words; below the film on phones the copy reads at 11.2:1 on #050505.
*Verified:* computed. Not verified with the real films, because the film hosts are blocked.
*Fix (allowed: "unreadable text over images"):* a soft local scrim behind the intro on ≥750 px, `.dpv-intro::before { content:""; position:absolute; inset:-2rem -3rem; z-index:-1; background: radial-gradient(closest-side, rgba(0,0,0,.55), transparent); }`, and `text-shadow: 0 0 40px rgba(0,0,0,.35)` on `.dpv-headline`. Check against the real films.

**RV-39 · P3 · `assets/dp-vault.css:224`: the drag hint is 4.49:1** (`rgba(255,255,255,.45)` on #050505, 10 px text). *Fix:* `.5` (5.3:1).

**RV-40 · P3 · `sections/dp-vault.liquid:50-52,191,197-198,220`: edge states**
- With zero products the page has no `<h1>`; it lives inside the stage. *Fix:* move the sr-only `<h1>` outside `{% if total_scenes > 0 %}`.
- With one product, "Anterior"/"Următor" and „01 / 01” still show but do nothing. *Fix:* wrap `.dpv-ctls` in `{% if total_scenes > 1 %}`.
- A category block with a label and no URL links to `#`. *Fix:* skip the link when `block.settings.url == blank`.
- Without JavaScript, the scene-list buttons and prev/next do nothing, but the grid still lists every product. *Fix:* `.dpv:not(.is-ready) .dpv-ctls, .dpv:not(.is-ready) .dpv-scenelist { display: none }` inside the existing `<noscript><style>`.

**RV-41 · P3 · `sections/dp-vault.liquid:78-93`: word fallbacks**
A one-word title with an empty `product.type` gets the first word of the collection title, which is "The" for "The Vault". The last-word fallback can put "piton" or "croco" as a giant word next to an embossed piece whose title mentions the pattern. That is not a claim the theme invents, but it reads like one (brief 3.4).
*Fix:* replace the collection-word fallback with an empty right word (don't render the `<h2>` when blank). Add to founder inputs: fill `donpiton.vault_word_left/right` for every embossed product.

**RV-42 · P3 · `assets/dp-vault.js:262-272,616-625`: lifecycle details**
- `disconnectedCallback` does not clear the films' `releaseTimer` and leaves the `<video>` with a revoked blob `src`. *Fix:* `this.films.forEach(f => f.reset())`.
- There is no `Shopify.designMode` check. The document-level ←/→ handler also catches the founder's arrow keys in the editor preview. *Fix:* skip `onKey` when `window.Shopify && Shopify.designMode` and focus is not inside the section.

**RV-43 · P3 · `sections/dp-vault.liquid:52`, `assets/dp-vault.js:191`: language**
The sr-only `<h1>` prints the collection title ("The Vault", English) on Romanian pages without `lang`. This is data, so the theme cannot know the language. *Fix:* founder names the collection in Romanian, or the orchestrator adds a section setting "Title language" that prints `lang`. The chevrons `◀ ▶` hard-coded in JS are `aria-hidden` and acceptable.

**RV-44 · P3 · `sections/dp-vault.liquid:63,69`: `<img>` without `src`** (the placeholder poster layers). *Fix:* add `hidden`, and remove it in `Film.load` when a poster URL exists. The CSS already hides `:not([src])`.

### Shared (owned by the orchestrator, affects both)

**RV-50 · P2 · `assets/dp-global.js:35-50`: `request()` has no timeout**
Brief 8.12 requires an `AbortController` timeout. If `/cart/add.js` hangs, the Runway spinner (`.is-loading`) and the Vault's disabled button stay stuck until the browser gives up.
*Fix:* `const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);`, pass `signal`, `clearTimeout` in `finally`, and map `AbortError` to `strings.cartError`.

## 3. `dp` metafields read by these sections (brief 8.16)

| Key | Read in | Type expected | When empty |
|---|---|---|---|
| `donpiton.model_cutout` | `dp-runway.liquid:117` (first product of a look) | file reference → image (`image_url`, `.width/.height`) | Block "Model cut-out" image is used first; if both are empty, an inline SVG silhouette (3 variants). The look still renders, count unchanged. |
| `donpiton.leather_type` | `dp-runway.liquid:169`; `dp-product-card.liquid:38` (Vault grid) | single-line text | Runway: falls back to `product.type`, then `product.vendor`, shown in the material slot. Neither is a material claim. Card: line hidden. |
| `donpiton.vault_word_left` / `donpiton.vault_word_right` | `dp-vault.liquid:79,83` | single-line text | Left: first word of the title. Right: last word of the title, else `product.type`, else first word of the collection title (see RV-41). |
| `donpiton.vault_blurb` | `dp-vault.liquid:105` | multi-line text | Description, HTML stripped, 140 characters; if the description is empty too, no blurb. |
| `donpiton.scrub_video_url` | `dp-vault.liquid:115` | URL (must allow CORS: fetched with `mode: 'cors'`) | Falls back to `donpiton.scrub_video`. |
| `donpiton.scrub_video` | `dp-vault.liquid:117` | file reference → video (`.sources`, MP4 up to 1280 px preferred) | Falls back to an image sequence from up to 8 product images (1400 px). With no images either: dark stage with words only. |
| `donpiton.scrub_anchors` | `dp-vault.liquid:138` | JSON `{fwdL,leftMax,fwdR,rightMax}` or `{start,end}` (seconds) | Linear mapping over the whole clip. |
| `donpiton.lowest_price_30d` | `dp-price.liquid:33` (Vault stage and grid) | money (owned by the product lane) | The compare-at price and Omnibus line are hidden. |
| `donpiton.edition` | `dp-product-card.liquid:39` (Vault grid) | single-line text | Badge hidden. |

Neither section reads `donpiton.genuine_exotic`, and neither prints a genuine, origin, certificate or edition statement of its own. Material text appears only from `donpiton.leather_type` (Runway rows, Vault grid cards) and from founder-written titles and descriptions. Embossed pieces therefore get no genuine claim from these sections (see RV-41 for the word fallback).

## 4. Verified sound

- **Idempotent init:** custom elements guard with `_on` / `_booted`; scripts guard re-definition. *Read.*
- **Theme-editor unload:** removing the Runway while the phone size sheet was open removed the `<body>` sheet host and released the scroll lock. Removing `<dp-vault>` removed the cursor elements and the `dpv-cursor-on` class. *Rendered.*
- **Runway cleanup on disconnect:** listeners via `AbortController`; `IntersectionObserver`, `ResizeObserver`, animation frames and timers are released. *Read.*
- **Runway design mode:** autoplay off, the reveal is immediate, `shopify:block:select` jumps to the look, `shopify:section:select` pauses. *Read.*
- **Runway keyboard:**
  - The stage is focusable; ←/→ change looks (rendered).
  - Prev/next, ticks and play/pause are buttons with names. Play/pause uses `aria-pressed`.
  - "Vezi look-ul" opens the popup and focuses Close; pins are focusable in the popup; Escape closes.
  - The phone size sheet is `role=dialog aria-modal`, traps Tab, closes with Escape and returns focus to "+".
  - All rendered.
- **Runway sizes and adding:**
  - Sizes are never guessed.
  - Unavailable combinations disable the confirm button and change its label to "Stoc epuizat".
  - Spinners and buttons are never left stuck after a failure.
  - Double taps are guarded by `is-loading`.
  - Rendered.
- **Runway reduced motion:** autoplay off, intro shown at once, physics snap, CSS animations off. Exception: the cursor (RV-11). *Rendered.*
- **Runway no-JavaScript:** nothing is left at opacity 0. The first hero and the images show without `.rw--js`. *Rendered.*
- **Runway plurals:** `runway.pieces` has one/few/other in Romanian; a look has at most 4 pieces, so "de" is never needed. Empty product slots are skipped and pin numbers stay sequential. *Read.*
- **Runway contrast (default light scheme):**
  - Text #151413 on white: 18.4:1. Muted #66625c on white: 6.06:1. White on the #151413 selected pill: 18.4:1.
  - Pin dots and tooltips are #151413 on ≥86 % white.
  - Disabled states are exempt.
  - Unselected pill borders #c8c8c8 are 1.67:1, but each pill is identified by its label text, so they are not required to reach 3:1.
  - Computed.
- **Vault keyboard:**
  - Prev/next are buttons with names.
  - The hidden scene list appears on focus, with roving tabindex (↑/↓/Home/End).
  - ←/→ change scenes outside form fields and dialogs.
  - Every scene change is announced in Romanian through `[data-live]` („Piesa 2 din 6: Geantă tote”).
  - Rendered.
- **Vault touch on phones:** `touch-action: pan-y` lets a vertical swipe scroll the page (pointercancel ends the gesture); a horizontal drag turns the piece; links and buttons are excluded from the gesture. The grid and footer stay reachable. *Read and rendered (scroll).*
- **Vault reduced motion:** static poster, no scrub, parallax or cursor, no video or neighbour downloads (12 requests vs 27). *Rendered.*
- **Vault no-JavaScript:** the `<noscript>` style plus the 3 s self-healing animation show the copy; all 6 grid product links work. *Rendered.*
- **Vault data handling:**
  - `Save-Data` skips video.
  - A video or CORS failure falls back to the image sequence.
  - Pruning keeps the current scene and its neighbours and revokes object URLs.
  - Seeking is never queued (`!v.seeking`, 1/48 s threshold).
  - Read.
- **Vault without vault words:** words are derived from the title ("Geantă / bowling"). *Rendered.*
- **Vault add to cart:** goes through `DonPiton.cart.add`. The error surfaces in the toast with Shopify's message; the button recovers after 1.6 s. *Rendered.*
- **Vault pagination:** stage scenes = the first `max_scenes` products of the current page; the counter matches the stage; `paginate.parts` and `aria-current` follow Dawn's pattern. *Read.*
- **Loading scope:** both sections load their CSS and JS only where they are used (`stylesheet_tag` + `defer`). *Read.*
- **Console:** no errors or warnings on either page at 1440 and 390. *Rendered.*
- **Vault contrast on #050505 (phone copy band, grid):** blurb 11.2:1, bar 12.8:1, scroll hint 7.3:1, grid count 7.3:1, filters 14.6:1. *Computed.*

## 5. Could not verify

- Real cut-outs, posters and films: the external hosts are blocked in the sandbox. That leaves unchecked: scrub smoothness, keyframe spacing, contrast over real footage (RV-38) and the CORS headers on the Shopify CDN for the cut-out probe and the video `fetch`.
- Whether Shopify's `/cart/add.js` adds the other items when one item in `items[]` returns 422 (the docs are silent; see RV-08).
- Mid-range Android performance. Only a headless CPU-throttled lab test was possible (RV-17).
- Theme-editor events in a real editor. Unload was simulated by removing the element.
- Sold-out products and variants: the sample data has none. Those paths were read, or simulated by flipping a variant in the page.
- How `donpiton.lowest_price_30d | money` behaves for a money-type metafield (product lane).

## 6. Proposals (need founder approval)

- Remove the "Bundle discount shown" setting, or tie it to a real automatic discount (RV-13).
- Encode the scrub films with short keyframes (all-intra) or deliver an image-sequence fallback for phones. Shopify's re-encode makes seeking choppy.
- Rename "The Vault" collection in Romanian, or add a "title language" setting (RV-43).

---

## Build phase — what was done

Files changed: `sections/dp-runway.liquid`, `assets/dp-runway.css`, `assets/dp-runway.js`, `sections/dp-vault.liquid`, `assets/dp-vault.css`, `assets/dp-vault.js` and `templates/collection.vault.json`. No locale keys were added: the coordinator had already added them. No shared files and no renderer files were changed.

### Status per finding

- Fixed: RV-01 to RV-12, RV-14 to RV-18, RV-30 to RV-44.
- RV-13: the setting is kept at 0, and its help text now says it may only be set when an automatic discount with the same percentage exists in Shopify admin → Discounts, and that the theme cannot check this.
- RV-19: nothing to build, per the coordinator's decision.
- RV-50: done by the coordinator.
- The 320 px overflow on the Runway, reported by another auditor, did not reproduce in any mode. As a safeguard, the section and the stage now clip horizontally (`overflow-x: clip`).

### What the customer will notice

**Runway**
- On phones, a play/pause button now sits at the right end of the progress line. Swiping also stops the automatic look changes.
- Automatic look changes wait while keyboard focus is inside the Runway. They are no longer read aloud by screen readers.
- A product with a single variant is added straight from "+" and by "Adaugă tot look-ul", with no picker.
- The picker messages now say "variantă" instead of "mărime".
- The bundle note counts only the pieces that can be bought. When every piece is sold out, no total is shown and the button reads "Stoc epuizat".
- If adding fails, the message also appears in the toast. The cart is then read again, and any pieces that did get in are shown as added.
- If a piece is removed in the cart drawer, its "+" in the Runway works again.
- Screen readers now say "indisponibil" for unavailable sizes or colours.
- In the "View look" popup, Tab reaches Close first and then the pins. Enter on a pin moves to that piece in the list. Closing the popup returns focus to the "Vezi look-ul" button. On desktop the hint reads „Alege un punct…”.
- On desktop, the queue figures are no longer extra Tab stops; the ticks already do the same job.
- With reduced motion or Windows high contrast on, the custom cursor is off. In high contrast mode the selected size and the button edges are now visible.
- Without JavaScript, every look's pieces are listed with links to their product pages, and controls that need a script are hidden.
- When no look has a product yet, the page still shows its title as the `<h1>`.

**Vault**
- On phones the layout is now four rows: piece, copy, hint, bottom bar. Nothing overlaps at 320–430 px or in landscape, even with an extra price line and the add button.
- Very long giant words are set smaller, so they no longer clip or cover the copy.
- A soft shade behind the desktop copy and a light shadow on the giant words keep the text readable over light pieces.
- The dot-and-ring cursor appears only over the stage. Elsewhere the normal cursor stays, and the custom cursor is off in high contrast mode.
- Shift + ←/→ turns the piece. Screen readers get this hint.
- Enter on a product in the grid opens the product page. A mouse click still shows the piece in the stage.
- "Adaugă în coș" appears only for products with exactly one variant. Focus stays on the button. When the drawer opens, closing it returns focus to the button. Without the drawer, a toast confirms the add.
- On phones and slow connections, the film or image sequence loads only after about 2 s on screen or at the first touch. Phones use 900 px frames and do not preload neighbouring pieces.
- The prev/next buttons are hidden when there is only one piece. Category links with no URL are hidden.
- The page `<h1>` exists even with zero products. It carries `lang="en"` through the new setting "Collection title is in English", which is turned on in `collection.vault.json`.
- The drag hint is slightly brighter (now 5.3:1).
- The right giant word no longer falls back to a word from the collection title.
- In the theme editor, the arrow keys no longer change pieces unless focus is in the Vault.

### Shared files

Nothing is needed. One observation for the orchestrator: the cart drawer title shows "1 produse"; the Romanian plural for 1 should be "1 produs".

### How this was tested

- Built into `/tmp/runway-vault-site` and served on port 8813.
- Playwright Chrome at 320, 360, 390, 430 and 1440 px, and in landscape at 667×375 and 844×390.
- Keyboard only, reduced motion (also switched while the page was open), JavaScript off, and forced colours.
- Stubbed cart failures to test the error paths.
- Sold-out products and empty looks, via a patched copy of the renderer in `/tmp/rv-exp` (the repository renderer is untouched).
- The browser console is clean on both pages.
- `check_theme.py` reports 0 errors, and `node --check` passes for both scripts.

### Could not test

- Real films and cut-outs (their hosts are blocked here).
- Shopify's behaviour on a partial add.
- A real mid-range Android phone.
- The real theme editor.
