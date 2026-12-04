# Design lock — the design system the theme already uses

Extracted from `assets/dp-base.css` (the foundation), the seven other stylesheets, inline styles in sections and `config/settings_schema.json`, on 30 Nov 2026. Every new style must use these tokens and patterns. Nothing here is a proposal; it records what exists.

## 1. Colour

The palette is monochrome. The only chromatic value is `--dp-copper #b9826b`, which is used solely as an optional logo tint (`settings.logo_tint`).

### Dark scheme (default, every template except the Runway)

| Token | Value | Used for |
|---|---|---|
| `--dp-bg` / `--dp-black` | `#050505` | page background |
| `--dp-fg` | `#fff` | text, icons |
| `--dp-fg-muted` | `rgba(255,255,255,.66)` | secondary text, labels (≈ 8.9:1 on `#050505`) |
| `--dp-fg-faint` | `rgba(255,255,255,.42)` | decorative and large text only (≈ 4.0:1 — below 4.5:1, so never body-size text) |
| `--dp-line` | `rgba(255,255,255,.12)` | hairlines |
| `--dp-line-strong` | `rgba(255,255,255,.24)` | input and ghost-button borders |
| `--dp-surface` / `--dp-surface-2` | `#0b0b0b` / `#141414` | cards, media frames |
| `--dp-btn-bg` / `--dp-btn-fg` / hover | `#fff` / `#000` / `#e2e2e6` | primary pill button |
| `--dp-focus` | `#fff` | focus ring |
| white alphas | `--dp-w-04 … --dp-w-66` (.04 .08 .12 .15 .22 .25 .42 .66) | glass fills, borders, sheens |
| error | `#ff8a8a` (border), `#ff9b9b` (text) | invalid field, error message |

### Light scheme (Runway only — `body[data-dp-scheme="light"]`, set in `layout/theme.liquid` when the template suffix is `runway`)

| Token | Value |
|---|---|
| `--dp-bg` | `#fff` |
| `--dp-fg` | `#151413` |
| `--dp-fg-muted` | `#66625c` (≈ 6:1 on white) |
| `--dp-fg-faint` | `#8a857e` |
| `--dp-line` / `--dp-line-strong` | `#e4e4e4` / `#c8c8c8` |
| `--dp-surface-2` | `#f4f4f4` |
| button | `#151413` on `#fff` text, hover `#2c2a28` |
| `--dp-focus` | `#151413` |
| error text | `#b3261e` |

The Runway stylesheet aliases these as `--rw-c-*` (`--rw-c-text #151413`, `--rw-c-muted #66625c`, `--rw-c-line #c8c8c8`, `--rw-c-accent #0e0e0e`). Content pages alias the dark values as `--g-*` (`--g-mut .68`, `--g-dim .58`, `--g-line .16`, `--g-line-soft .09`, `--g-glass .06`).

## 2. Typography

- **Two families, self-hosted** (SIL OFL): "DP Display" = Inter Display 300/400/500 for headings; "DP Text" = Inter 400/500/600 for everything else. `font-display: swap`. Two files are preloaded (`dp-interdisplay-300.woff`, `dp-inter-400.woff`); the preload URL deliberately drops the `?v=` query so it matches the relative `url()` in the CSS.
- **Scale:** hero `clamp(50px, 8.6vw, 150px)` · h1 `clamp(40px, 6vw, 96px)` · h2 `clamp(30px, 4.2vw, 56px)` · h3 `clamp(19px, 1.7vw, 24px)` · h4–h6 17px · body 15px · small 13px · label 11px. Vault headline `clamp(56px, 10.5vw, 190px)` (phones `clamp(44px, 15vw, 76px)`).
- **Headings:** weight 300, line-height 1.04 (h1 .95), letter-spacing −.02em (h1 −.025em), `text-wrap: balance`. Display class: −.03em, line-height .92.
- **Body:** 15px / 1.6, weight 400, antialiased, `text-wrap: pretty` on paragraphs.
- **Labels / eyebrows (`.dp-label`):** 11px, weight 500, letter-spacing .22em, uppercase, muted colour. Uppercase is always applied in CSS, never typed in the copy.
- **Buttons:** 13px (15px from 640px), weight 600, letter-spacing −.01em.
- Inputs use 16px text to stop iOS zooming.

## 3. Spacing, grid, containers

- Container `.dp-container`: max-width 1280px (`--dp-max`), side padding 16px, 32px from 640px (`--dp-gutter`).
- Section rhythm uses fluid clamps, e.g. `clamp(72px, 10vw, 150px)` vertical padding on large sections and `clamp(64px, 9vw, 130px)` on content pages. There is no numeric spacing scale; small gaps are 4/6/8/10/12/14/16/18/22/24/28/32px.
- Header height token `--dp-header-h` 80px (light scheme 88px, 68px on phones), kept current by `dp-chrome.js`; `html { scroll-padding-top: calc(var(--dp-header-h) + 16px) }`.

## 4. Breakpoints (exactly as written)

`min-width: 640px` (gutters, button size) · `min-width: 750px` (main phone/desktop split; `max-width: 749px` is its mirror) · `min-width: 1100px` (wide layouts) · rare: 768px, 1024px, `max-width: 549px`, `max-width: 374px`, a landscape rule `max-height: 520px`. Input-capability queries: `(hover: hover)`, `(pointer: fine)`, `(pointer: coarse)`.

## 5. Shape, borders, shadows, glass

- Radii: pill `999px` (`--dp-radius-pill`) for buttons, chips, header pills; glass panels `28px` (`--dp-radius-glass`); inputs `14px`; checkboxes `6px`; small media/thumbs `2–4px` or square; Runway buttons square (`--rw-btn-radius: 0`) with pill chips (`30px`).
- Borders are 1px hairlines in the line tokens.
- **Glass (`.dp-glass`):** `rgba(255,255,255,.08)` fill, 1px `rgba(255,255,255,.15)` border, `backdrop-filter: blur(40px) saturate(1.5)`, shadow `0 8px 40px rgba(0,0,0,.35)` plus inset top highlight, a 96px top sheen and a 160px corner glow. Fallback without `backdrop-filter`: `rgba(20,20,20,.92)` solid. Content pages use `.dpg-glass` with the same recipe.
- Toast: pill, `rgba(12,12,12,.86)` with blur 24px.
- Ambient dot grid (`.dp-dotgrid`): 1px white dots on a 24px grid at 5% opacity.

## 6. Layers (z-index)

`--dp-z-film 1` · `--dp-z-content 10` · `--dp-z-blur 30` · `--dp-z-header 50` · `--dp-z-menu 60` · `--dp-z-drawer 70` · `--dp-z-cursor 90` · `--dp-z-toast 100`. The Runway keeps its own internal layers (1500–1700) and the product page sticky bar uses 40. The Vault cursor sits at 9999.

## 7. Motion

- Easings: `--dp-ease cubic-bezier(.16,1,.3,1)` (default), `--dp-ease-silk (.65,0,.35,1)`, `--dp-ease-spring (.34,1.56,.64,1)`, `--dp-ease-sheet (.32,.72,0,1)`. Durations: quick 300ms, slow 700ms; long reveals .9–1.4s; Runway morphs 900ms.
- What moves: the scroll-scrubbed home film; reveal-on-scroll (`[data-dp-reveal]`); the "scramble" text effect on headings (`[data-dp-scramble]`, `DonPiton.scramble`, switchable with the `motion_scramble` theme setting); link underline swipe (`.dp-link`); button spring scale (hover 1.03, active .97); the Runway ring; the Vault pointer-scrubbed film with pointer parallax and a dot-and-ring cursor; Lenis smooth scrolling on the desktop home page only.
- Reduced motion: a global rule cuts every animation and transition to .001ms; scripts read `DonPitonConfig.reducedMotion` and skip scrubbing, scramble, parallax and the custom cursor.

## 8. Components

| Component | Pattern |
|---|---|
| Primary button `.dp-btn` | white pill, black text, min-height 44px (48px ≥ 640px), states: hover, active, `:focus-visible` (2px ring, 3px offset), `[disabled]`/`aria-disabled` (opacity .45), `aria-busy` (opacity .7) |
| Ghost button `.dp-btn--ghost` | transparent, 1px strong line, hover white 8% fill; `--block`, `--small` (36px) modifiers |
| Text link `.dp-link` | permanent 1px underline that re-draws left-to-right on hover; `--quiet` draws in on hover only |
| Inputs `.dp-input/.dp-textarea/.dp-select` | min-height 48px, 14px radius, strong-line border, white 4% fill; label `.dp-field__label` in label style above |
| Checkbox `.dp-check` | 22px custom box, spring tick, grid with text |
| Messages `.dp-form-message--error/--success` | 13px text; errors `#ff9b9b` (light: `#b3261e`) |
| Product card `.dp-pcard` | dark "museum" card: 4:5 frame on `--dp-surface`, title and price beneath, whole card is one link |
| Price `snippets/dp-price` | price, VAT note in label style, compare-at and 30-day lowest price line |
| Drawer (cart) / fullscreen menu / search overlay | glass or solid black panels above the page, closed by Escape, backdrop and close button |
| Accordions | native `<details>/<summary>` |
| Toast `#dp-toast` | single polite live region, pill, bottom centre, respects the bottom safe area |
| Media frames | `.dp-placeholder` neutral frame when an image is missing |
| Focus | `:focus-visible { outline: 2px solid var(--dp-focus); outline-offset: 3px }` everywhere |

## 9. Code conventions

- Every class, file, section and snippet is prefixed `dp-` (content pages `dpg-`, Vault `dpv-`, Runway `rw-`).
- Shared JavaScript contract in `assets/dp-global.js`: `window.DonPiton = { cart: { add, get, change, open, close }, formatMoney, toast, scramble, reducedMotion, lockScroll }`; events `dp:cart:change`, `dp:cart:open`; cart count elements carry `[data-dp-cart-count]`. Configuration and translated strings reach scripts only through `window.DonPitonConfig` (defined in `layout/theme.liquid`).
- Components are vanilla custom elements; no build step, no libraries except Lenis (lazy, desktop home only).
- Product data lives in the `donpiton` metafield namespace.

## 10. Writing tone (existing strings)

- **Romanian (default):** informal "tu" ("Coșul tău este gol", "Adaugă în coș"). The one exception is the legally worded withdrawal button, which uses the statute's formal wording ("Retrageți-vă din contract aici", "Confirmați retragerea"). Sentence case; no exclamation marks; short, quiet sentences. Diacritics with comma below (ș, ț). Quotation marks „…”.
- **English:** sentence case, short. Spelling is not yet consistent between "bag" and "cart" (audit item).
- **Brand name:** lowercase "don piton" in the brand's own voice; the tagline is always "rare by nature. scarce by design." in English, lowercase, on both languages. Some strings currently write "Don Piton" (audit item).
- Labels and eyebrows are typed in normal case and uppercased by CSS.

## 11. Tokens added by this work

None yet. Any addition is recorded here with its reason.
