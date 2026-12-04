# Status — don piton store completion

Working branch: `dp/complete-store` (from `main` at `2d35142`). Updated: 4 Dec 2026.

## Where things stand (2 Dec 2026)

- The founder chose Signature, then asked for a crafted, less floaty finish (Atelier) and, within
  the hour, for a Yeezy-like compact site that is not plain: a python moving down the page while
  scrolling, a page per leather with its own colour and texture, smooth transitions. Answers to
  the questions: light stone base with leather pages tinted; python drawn in code; copper and
  stitching kept as accents; embossed pieces on their own page; every logo = the original snake dp.
- Built: Brand finish setting with Stone (default), Atelier and Glass; leather pages; swatch book
  and product grid on home; scrolling python; view transitions; COD and made-to-measure wording.
- Darker Stone (2 Dec, second round): every page on black, leather pages tinted; the original dp
  logo (cut out of the founder's file) in every logo spot and as the favicon; real leather photos
  across the leather pages and swatches (croc, ostrich, lizard; python made on Higgsfield from the
  founder's two skin photos); the background python is the real skin laid along the body with a
  real head photo. Home has two rows: leathers (Runway, Croc, Ostrich, LZRD, Python, Embossed) and
  pieces (Jackets, Bags, Wallets & phone cases, Belts & others).
- English is the theme's default language (`locales/en.default.json`, `ro.json`) and every template
  is written in English. The Romanian template copy is in git history (commit 40104e8 and before)
  for the Translate & Adapt pass. Section-schema defaults (what a new section starts with in the
  theme editor) are still partly Romanian.
- 3 Dec: the hero plays the newest Higgsfield film (turquoise python biker jacket, 9:16,
  Seedance 2.5, job 3a2b1ff4) once and holds its last frame, standing in the middle of the frame;
  Stone no longer scrubs the film on scroll (seeking plus a 55px blur caused the stutter). The
  python is a vertical, longer, wider snake on a narrow canvas in the middle, baked once and bent
  per frame. Headless test: slowest 5% of frames 67 ms before, 17 ms after. About page rewritten.
  Tiles (home) and leather bands take an optional photo (theme editor) for the founder's photos.
  Edits to the preview theme go through theme_bash line patches (/tmp/mkpatch.py style), checked
  against checksumMd5.
- 3 Dec (evening round), all on the preview theme and checked against checksumMd5:
  - Bespoke: new collection `bespoke` (template `collection.bespoke`, section dp-bespoke): band, four
    steps of a commission, the five skins, "Begin your piece" to /pages/contact?subject=Bespoke (the
    contact form now preselects a subject from `?subject=`), withdrawal note mirroring FAQ b20. No
    price or delivery promise anywhere.
  - Lizard: collection `lzrd` renamed "Lizard", handle `lizard` (redirect from /collections/lzrd).
    The template suffix and the internal key stay `lzrd`; the capsule stays "LZRD Collection".
  - Men, Women, Kids: empty collections, published. Main menu, grouped: Leathers (Croc, Ostrich,
    Lizard, Python, Embossed), Pieces (Jackets, Bags, Wallets & phone cases, Belts & others), Men,
    women & kids (Men, Women, Kids), then Bespoke, Runway, The Vault, About. The fullscreen menu shows
    the three groups as side-by-side columns and the rest on one line below; the header bar takes the
    first group's links. Shop menu (footer) has the same categories, flat.
  - Typeface (founder's choice the same evening, after Cormorant was rejected): Tenor Sans for all
    text, self-hosted in Files (dp-tenor-sans-latin-400.woff2, dp-tenor-sans-latin-ext-400.woff2),
    @font-face in dp-finish, `font-synthesis: style` (one weight, no fake bold). Large words a size
    smaller (Tenor is wider). The font picker setting was removed.
  - Leather galleries (section dp-leather-gallery) on Croc and Ostrich: 12 images each from the
    3 Dec Higgsfield generations, in Files as dp-gal-croc-01..12 and dp-gal-ostrich-01..12, with
    "AI-generated images". No new python or lizard images were generated, so those pages are as before.
  - Cowhide render (2 credits) in Files as dp-leather-cowhide.png: Embossed swatch, band and page.
  - Film: the 30 s 16:9 film 0dcf5a53 (1920x1080), parts 0-3.95 s (python) and 8.85-27.3 s (python
    on the woman, clutch, hornback macro, vanity case, both bags), skipping the jacket close-up at
    4-8.8 s. It now follows the hero's 5 s jacket shot in the same frame (hero settings reel_url,
    reel_parts; assets/dp-film.js in sequence mode; dp-home.js fades between them and loops:
    jacket, film, jacket...). The separate film section was taken off the home page (the section
    file stays). Offline test with coloured stand-ins: no frame from a skipped stretch, clean loop.
  - Copy: hero, Why don piton, About, FAQ, Guide, collection descriptions rewritten; no line of the
    "every piece says plainly what it is made of" kind is left.
- 3 Dec (late, after the founder's 22:52 message: "the text and font is just right", the
  "Discover the collections" lettering is great and stays), on the preview theme, checked against
  checksumMd5 (commit 28198dd on Shopify):
  - Garden background: the founder's photo of a dark planted wall, the frame and wall cropped away,
    in Files as dp-garden-desktop.jpg (1896x1266) and dp-garden-mobile.jpg (948x2307: the left half
    of the wall above the right half, cross-faded through the foliage). A fixed layer behind every
    dark page (body::after, z-index -3, height 100lvh so phones do not jump), under a veil tinted with
    the page colour; leather textures and the python sit above it. Vault page wrapper transparent.
  - Black surfaces at 80%: every dark embossed surface (glass panels, tiles, cards, newsletter box,
    product and gallery frames, the piece and runway swatches, the footer). The menu, search, cart
    drawer and filter sheet stay opaque (they sit over the page).
  - Category tiles: each 5% narrower, the room going into the gaps (14px to about 27px on desktop),
    so the python shows between them; the centre gap sits on the python's column.
  - Python rewritten (dp-stone.js): it lies on the page and follows a serpenoid path (the curve real
    snakes trace) with bends of changing depth; scrolling carries it with the page and it crawls
    after at a python's pace (about 1.25 bends a second), never backwards; out of sight it is laid
    again just above the screen and crawls back in. The skin photo is wrapped round a cylinder
    (only the upper half shows, foreshortened at the flanks), lit from above with a sheen, its scale
    following the girth; narrow neck, heavy middle, short fine tail; the head photo is smaller than
    the body and its neck fades into the body. At rest it flicks its tongue every few seconds.
    CSS: opacity .95, one drop shadow (two doubled the frame cost). Bake 20-35 ms once per size;
    0.5 ms of script per frame. Reduced motion: still, no tongue.
  - Upload lesson, again: files sent by URL (themeFilesUpsert) land on Shopify but not in the
    theme_bash working copy; the same patch was applied through theme_bash and committed so both match.
- 4 Dec (just after midnight, founder's 23:40 message), on the preview theme, checked against
  checksumMd5 (Shopify commit 9342d57):
  - Python: now a head-steered trail (dp-stone.js). Scrolled back up past 10% of the screen, it turns
    round in a tight loop toward the middle and slithers up to rest at 30% of the screen; scrolled
    down, it turns again and rests low. Out of sight, it is laid just beyond the edge it comes in
    from. Offline test: down, back up (turn), down again, long jumps both ways.
  - 3D garden (new assets/dp-garden.js, layout/theme.liquid): the garden is a real layer
    (.dp-garden) that drifts slower than the page and a few pixels against the pointer on desktop;
    12 leaf cut-outs (6 shapes, day and night: dp-leaf-<kind>-day/-night.png in Files, cut from the
    two photos; night leaves graded from the day ones) lie in front of the page (z-index 20, under
    header and menu), move 1.3x the page (phones 1.22x), throw a CSS shadow, sway; never take a
    click. First leaf in the hero's free top-right corner; on phones all leaves come from the right
    (type is flush left). Not on the cart page or the Runway.
  - Night / day: icon in the header bar (sun at night, moon by day), "Night / Day" in the menu's top
    bar. Day = body[data-dp-scheme="light"] (the Stone light tokens) over the daylight garden
    (dp-garden-day-desktop.jpg 1890x1251, dp-garden-day-mobile.jpg 945x2277) under a pale veil;
    leather pages get their pale tints; pale surfaces at 80%; darker muted type and a pale halo on
    type over the garden; the product details on a pale panel. Choice kept in localStorage
    ('dp-mode'), applied by an inline script at the top of <body> before paint; switching is a
    0.7 s cross-fade (view transition). Runway stays light, no switch. Locale keys header.mode.*.
  - Menu: the current mode's garden behind it, blurred 9px, under a dark veil.
  - "Shop by piece" names: one size per row from the tile width (container units), so "wallets &
    phone cases" is one line on desktop and two lines inside the stitching on phones.
  - Headless timing: script work about 1 ms a frame; the leaves' shadows cost about 4 ms a frame in
    software rendering only (GPU in real browsers).
- 4 Dec, afternoon (founder's 16:34 message), preview theme checked against checksumMd5 (Shopify
  commit 68142ee):
  - Neon sign now a banner a third of the screen high (min 270px phones, 300px desktop), letters
    spaced wider (.16em / .82em), wall at 80% like the other dark surfaces, foot fades over 40px. A
    frame of leaves at three depths: far ones on the wall behind the sign (dp-intro.js builds them
    from the garden's leaf photos; dimmed, slightly soft, drifting at 0.22x), near ones in front
    (dp-garden.js, two depths at k 1.42 / 1.2). The scroll cue line is gone.
  - Leaves down the page on both sides at every step (left half a step after right); on phones the
    left ones show about a third of the leaf instead of a tip.
  - Home leather tile "croc" reads "crocodile" (block label). The header menu, footer and the
    collection title still say "Croc" (store navigation and collection data).
  - Menu on phones (<640px): Night / Day on its own line under Close.
  - Product names: a release number (N°001C, N°001o) keeps its case on cards and in the breadcrumb;
    option values are not uppercased ("S (22cm)").
- Store data, 4 Dec: the store had no products. Created and published to the Online Store 8 products
  with the founder's photos (12 images in Files, converted to JPEG): N°001C black crocodile tote bag
  1450, N°001C black crocodile backpack 750, N°001o grey / black / green ostrich bowling bag 450 each
  (black and green take the grey one's price: same model), black ostrich men's wallet 300, brown
  crocodile men's wallet 350, brown hornback crocodile men's wallet 350 (founder: two different
  wallets). Option "Size" (L, OS, S (22cm)); metafield donpiton.leather_type "Crocodile/Ostrich
  leather, lambskin lining"; description "Size / Material" as the founder wrote it; genuine_exotic
  not set; stock not tracked. Collections: bags (5), wallets-phone-cases (3), men (backpack +
  wallets), women (tote + bowling bags), croc (4), ostrich (4). Prices are entered as euro numbers;
  the store currency is still RON, so Shopify shows "450,00 lei" until the founder switches it.
- Preview (GitHub): the sample catalogue is replaced by the same 8 products (tools/render/
  preview_data.py), shown in euro ("1.450€"); runway looks, Vault and LZRD lists are empty.
- 4 Dec (founder's 03:24 message), on the preview theme, checked against checksumMd5 (Shopify
  commit af569df):
  - Neon sign (new sections/dp-home-intro.liquid, assets/dp-intro.css, assets/dp-intro.js), first
    on the home page: "don piton / exotics" in fuchsia neon (#ff2bd6, a section setting) with the dp
    mark as one tube along the logo's outline (an SVG path traced from assets/dp-logo-mark.png),
    on a dark quilted wall, the same at night and by day. It lights up once with a flicker (CSS);
    scrolling, it sinks at 0.3x and fades by 58% of its screen; the wall's foot (16vh) fades into
    the garden. The header bar is clear with light type while the dark wall is under it. The
    Higgsfield neon video was not found in the history, so the sign is built in code. The hero's
    film and headline reveal now start when the hero comes into view (dp-home.js whenSeen).
  - Day mode easier to read: the day garden is a softened copy (dp-garden-day-soft-desktop/-mobile
    .jpg in Files: blurred about 3 px, 18% less saturated; the sharp photo stays as fallback) under
    a stronger pale veil; denser pale halo; darker muted type (#2f2b26); the name, leather and price
    under each piece on a pale plate; eyebrows solid.
  - Leaves on both sides on phones too (left ones smaller, only their tip over the margin).
  - Cart page: lines on the same stitched panel as the summary; display type for names and total;
    the order note folds away under Check out (open when there is a note; kept open and typed text
    kept when a quantity changes); no python on the cart. Drawer by day: pale stone panel.
  - Bags photo (founder's, 1080x1920): dp-cat-bags-tile.jpg (4:3) on the "bags" tile in Shop by
    piece; dp-cat-bags.jpg (16:9, sides extended a little in the dark) set as the Bags collection
    image (it had none), so it heads /collections/bags and the collections list. Alt text says
    "texture", no claim of genuine skin.
  - The home "Join the circle" subscribe section is switched off ("disabled": true, its text kept):
    the footer's subscribe form, on every page, is the only one.
  - Tests: cart behaviour script (6 PASS) plus a note-fold check; screenshots night and day,
    desktop and phone; Shopify screenshots of / and /collections/bags.
- Higgsfield credits used this round: 2 (the cowhide render). The 44 product images were made
  earlier in the day.
- Higgsfield credits used for the photos: 16 (5 images + 3 python images, gpt_image_2_6, 2 each).
- Store: preview theme "don piton — Stone (preview)", id 202908959064 (unpublished). Two older
  copies are named "old copy (safe to delete)" (202907189592, 202908860760): Shopify's screenshot
  tool renders its own working copy of a theme, so files sent by URL did not show until a fresh
  copy was taken. Edit this theme through theme_bash from now on.
- Collections: croc, ostrich, lizard (template lzrd), python, embossed, runway, vault, bespoke,
  men, women, kids, jackets, bags, wallets-phone-cases, belts-others. Pages retitled in English (About, Guide, FAQ, Right of
  withdrawal; handles unchanged). Menus: donpiton-main (header), donpiton-shop and donpiton-info
  (footer). Existing Shopify default menus untouched. 16 product metafield definitions (donpiton).
- QA switches in dp-stone.js: `?dp_snake_y=<px>` pins the snake, `?dp_snake_top=1` lifts it above
  the page (screenshots only; the screenshot window is 600 px tall).
- Upload lessons: a `}` inside a string in `{{ }}` ends the tag in Shopify's parser; setting labels
  must be 70 characters or fewer; a relative `url()` inside a CSS variable resolves against the
  page, so asset URLs for variables are printed from Liquid; theme JSON on Shopify carries a
  9-line comment header on some files (`jq --jsonc`; strip it before line patches, then check sizes). Renaming the default locale needs steps (delete the old default,
  then upload the new one), since a theme cannot hold two defaults or two files for one language.
- Waiting on the founder: products (with leather metafields) in the collections; publishing the
  theme (his yes); cash on delivery switched on in Settings → Payments; deleting the two old copies.
- PR #1 open, not merged.

## Verification (final run, after the review fixes)

- `tools/check_theme.py`: 0 errors, 0 warnings. `node --check` on every changed script: clean.
- 32 pages rendered in Romanian and in English: no Liquid errors, no missing translations, no double-escaped text.
- 10 key pages × 7 widths (360–1920 px): no horizontal overflow, no script errors.
- Browser QA, 31 pages × phone and desktop, both languages: only the three known preview artefacts remain (journal tag page the preview does not build, Shopify's `/admin` link on the password page, the fallback `<img>` that `video_tag` prints).
- Behaviour checks in headless Chrome with simulated failures: Enter in a quantity field (cart page and drawer) updates the cart and never opens checkout; a failed change that cannot reload restores the old quantity; the cart note saves through the shared queue; an add whose read-back fails keeps the count; a hanging predictive search shows its error after 8 s; the plain price fallback drops the reduction and lowest-price lines.

## Review outcome

All 24 findings (R-1 … R-24 in the reviewer's report) were fixed; none rejected or deferred. The two that needed a judgement call:
- R-13: the English brand lines are marked `lang="en"`; the hero has a setting for it (on by default). Whether the hero should be capitalised is a founder question.
- R-17: Runway material comes only from `donpiton.leather_type`, so filling that field on every product is now a launch item in `FOUNDER-INPUTS.md`.

## Facts found in phase 0

- **The Shopify store cannot be reached through the API.** Shopify answers "This shop is unavailable for API access. The merchant may need to resolve a billing issue or upgrade their plan." Until the founder reactivates the store, nothing in the admin can be read or created: no themes, products, collections, pages, menus, metafield definitions or preview theme. Every store-side item in the brief (sections 8.16, 11, 12.3–12.5 on a real preview theme, 13 merge checks) is therefore blocked and listed in `FOUNDER-INPUTS.md`.
- Because the store is unreachable, rendered verification uses the static renderer in `tools/render/` (a Liquid interpreter with sample products, collections, pages and policies) instead of a Shopify preview theme.
- Higgsfield: 355.84 credits available (read-only check). No credits have been spent. The standing rule "ask before using credits" applies.
- Repository matched the brief's snapshot (`main` at `2d35142`, `gh-pages` holding a placeholder).

## Decisions and deviations from the brief

- **Design elevation is offered, not applied.** The founder's 1 Dec message asks for an "upper echelon, bigger than life" look; the brief forbids font and palette changes without approval. Two looks are on the preview for the founder to choose; the theme keeps the approved design until then.
- **Price reductions are measured against the 30-day lowest price, not compare-at** (EU Court of Justice C-330/23). Reductions are announced only in the store's own currency.
- **Unsure facts were removed, not reworded into new claims**; the exact removed text is listed for the founder (`audit/pages.md`).

- **`gh-pages` is refreshed, not left alone.** The founder asked earlier in this conversation for a browsable preview on GitHub; that request outranks the brief's default.
- **Legal policy drafts are not in this public repository.** They live in the founder's private "Legal drafts" document. `FOUNDER-INPUTS.md` points to it.
- **Locale files are edited directly** (`locales/ro.default.json`, `locales/en.json`). The earlier build merged them from partial files; that step is retired.
- Internal build references in code comments ("agent A", build-spec section numbers) were removed; they meant nothing to a later maintainer.

## Changes already on this branch (before the audit)

Found by rendering every template, each one would also break on Shopify:

- Vault: the stage never rendered because the scene count read a property Shopify does not have (`paginate.current_size`).
- Vault on phones: the piece now sits in the top of the screen with the copy below it; a vertical swipe scrolls the page (it used to change pieces, which made the grid and footer unreachable); a sideways drag still turns the piece.
- Vault intro: paragraphs of the description were glued together without a space.
- Search page: the whole results page was invisible (its root shared a class with the header's hidden search overlay).
- Password page and footer newsletter: the email row widened the page past a 390 px phone and clipped the button and consent text.
- Pages that load the collection stylesheet: the footer newsletter consent checkbox disappeared.
- Sort control on collections sat inside a second bordered box.
- Product page and cart drawer quantity steppers restyled each other.

## Next steps

1. Logo: when the file arrives, add it as an asset and use it in the logo snippet and favicon.
2. Founder: default language, products into leather collections, logo, then the yes to publish.
3. Footer menus on the store (still Horizon's footer menu) and translations of section texts.
