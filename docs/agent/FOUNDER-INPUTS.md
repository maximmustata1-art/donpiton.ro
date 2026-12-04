# Founder inputs — what only you can supply or do

Updated 3 Dec 2026. Blockers first. "Theme editor" means Shopify admin → Online Store → Themes → Customize.

## A. Blockers (the store cannot open, or breaks the law, without these)

1. **Done 2 Dec: the store is active.** The new theme is on the store as **"don piton — Stone (preview)"** (Online Store → Themes → Preview). It is not published; the live store keeps its current theme until you say yes. Already set up for you: the product fields (namespace `donpiton`); the collections Croc, Ostrich, Lizard, Python, Embossed, Runway, The Vault, Jackets, Bags, Wallets & phone cases and Belts & others; the pages About, Guide, FAQ and Right of withdrawal; the menus "don piton main" (header), "don piton shop" and "don piton information" (footer). Your existing menus and pages were not changed.
   - **Delete the two old copies** of the theme, named "old copy (safe to delete)" (Online Store → Themes → … → Remove). They were intermediate uploads.
   - **Language:** English is the primary language and the theme's default; all page text is English. To add Romanian: Settings → Languages → add Romanian, then translate with Shopify's Translate & Adapt app. The earlier Romanian wording of every page is kept in the project history and can be pasted in.
   - **Logo: done.** Your original dp logo with the coiled snake is now every logo on the site and the browser-tab icon.
   - **3 Dec:** new collections Bespoke, Men, Women and Kids (Men, Women and Kids are empty, as asked); "LZRD" the leather is now **Lizard** (the old address forwards to the new one); the capsule keeps the name LZRD Collection.
   - **Ostrich gallery check:** the vanity cases and bowling bags in the new Ostrich gallery were generated as genuine ostrich. If any of them will be sold as embossed cowhide, tell me and they move to the Embossed page.
   - **Typeface:** Tenor Sans everywhere (your choice, 3 Dec). The two font files are in Content → Files (dp-tenor-sans-…); please don't delete them.
   - **Photos per category:** the current leather photos and galleries stay until your renders and photos replace them.
   - **The Vault** is the archive of every piece: it lists every product, each one turnable in 360°, so the product cards elsewhere don't need it.
2. **Company identification.** Theme editor → Theme settings → Trader identity (legal): legal company name, CUI, Nr. Reg. Com., registered address, contact email, contact phone. They show in the footer on every page and on the contact page; each line is hidden while empty. Put the same details in Settings → Policies → Contact information.
3. **Withdrawal acknowledgement email.** The law requires you to email the customer an acknowledgement (content, date and time) without undue delay. Shopify's contact form only emails the store. Choose one of these:
   - an automatic reply on the mailbox that receives contact-form mail;
   - a Shopify Flow automation;
   - a forms service. The withdrawal page has an "Email-copy service URL" setting and a checkbox "The service above emails the customer a copy". Tick the checkbox only if that is true.
4. **Withdrawal page.** Theme settings → Trader identity → "Withdrawal page": pick the page. If it is empty, the theme falls back to a page with the handle `retragere`, and hides the link if that page doesn't exist.
5. **Product safety (GPSR).** Per product in the `donpiton.gpsr` field, or once for all in Theme settings → Trader identity → "Product safety (GPSR)". It needs the manufacturer's name, postal address and electronic contact. Your goods are made outside the EU, so it also needs the name and contact of an **EU responsible person**. The product-page block stays hidden until this is filled in.
6. **Harmonised legal-guarantee notice** (required since 27 Sept 2026). Download the official Romanian notice (Regulation (EU) 2025/1960, Annex I) and upload it in Theme settings → Legal guarantee notice.
7. **Policies.** Review the drafts in your private "Legal drafts" document (ideally with a Romanian lawyer), then publish them in Settings → Policies: refund, privacy, terms of service, shipping and contact information. The footer links only to published policies.
8. **Legal review** of the withdrawal page text, the model withdrawal form and the legal-guarantee wording. They are drafts wired into the theme, not final legal text. A lawyer should confirm the exact button wording „Confirmați retragerea".
9. **Products.** Add products, variants, prices, inventory and photos, and fill the `donpiton` fields: material, genuine-exotic yes/no, origin, care, dimensions, GPSR. Notes:
   - `donpiton.lowest_price_30d` must be a **money** metafield. A reduction is shown only when it is higher than today's price.
   - A product whose variants have different prices never shows a reduction.
   - Set every product's **vendor** to "don piton". It appears on the product page and in search-engine data.
   - **Put each piece in its leather collection and its piece collection** (Jackets, Bags, Wallets & phone cases, Belts & others): Croc, Ostrich, Lizard and Python hold only genuine skins; embossed pieces (e.g. the croc-look and ostrich-look vanity cases) go only in Embossed, whose page always says it is not exotic leather.
   - **Fill `donpiton.leather_type` (material) on every product.** It is the only source of the material shown on the product page and on Runway looks; the theme no longer guesses it from the product type, so a product without it shows no material at all.
   - Tick `donpiton.genuine_exotic` only for genuine python, crocodile, ostrich or lizard. The embossed vanity cases (brown and cream ostrich-look, pale pink croc-look) stay unticked.
10. **Payments, shipping, taxes, markets** (Settings). Then:
    - fill Theme settings → Shopping → "Payment methods note" with only the methods that are really active (it is empty and hidden now);
    - fill "Delivery promise" only with what you deliver everywhere you sell (also empty now);
    - confirm Settings → Taxes → "prices include tax": the "TVA inclus" notes follow that setting.
11. **CITES for worldwide shipping.** Genuine python, crocodile and most lizard skins are CITES-listed. Selling within the EU needs proof of legal import from your supplier (and, for the few Annex A species, an EU certificate per item). Shipping them **outside the EU needs a CITES re-export certificate for each shipment**, and some countries and US states restrict or ban imports of certain species. Your customs agent or the Romanian CITES authority confirms the details per species. Until the permits are in place, limit shipping of genuine exotic pieces to the EU (Settings → Shipping, or Markets). Embossed cowhide pieces are not affected.

## B. Needed before launch (visible gaps)

12. **ANPC SAL pictogram.** Download the official 250 × 50 file from anpc.ro and upload it in Theme settings → Trader identity → ANPC. A working text link is shown until then.
13. **Film poster and tile images.** Theme editor → Home → Hero film → "Poster / still image", and each collection tile → "Image". Without them, visitors with reduced motion, data-saver or no JavaScript see a generated texture instead of your film.
14. **Re-host the films on Shopify** (Content → Files). The home film and tile films load from the Higgsfield media server today. I can do this once the store is reachable.
15. **Logo, favicon, social sharing image** (1200 × 630): Theme settings → Logo & favicon.
16. **Store name** in Settings → General: "don piton" (lowercase). It appears in the logo's accessible name, the copyright line and the gift card.
17. **Runway looks.** Theme editor → Runway collection → each Look → Pieces 1–4. On the real store the Runway shows nothing until the looks have products.
18. **Vault words.** For every piece in the Vault, fill `donpiton.vault_word_left/right`. Without them, genuine exotic pieces take the words from the product title; embossed pieces show only the first title word, so that a title word like "croco" never appears in giant type as a material claim.
19. **Size guide.** Fill the measurements in Theme editor → Guide → Size tables (centimetres; watch straps in millimetres). The size-guide link under size options appears once Theme editor → Product → "Size guide page" is set.
20. **Cookie banner** (Settings → Customer privacy): turn it on for the EU. The footer's cookie-preferences link appears only when it is on.
21. **Marketing consent**: turn on double opt-in for email marketing.
22. **Languages.** English is primary and all page text is in English. When you add Romanian, translate the page texts with Translate & Adapt (the withdrawal page, FAQ and story texts are section settings), and check that checkout, customer accounts and notification emails have Romanian text.
23. **Customer account pages branding** (Settings → Checkout → Customize): logo, background `#050505`, white text, Inter.
24. **Collections.** Put products into `runway`, `vault` and the capsule collections. In Theme settings → Shopping, choose the two collections the empty cart links to.
25. **Runway bundle discount.** Leave the "Bundle discount shown" setting at 0, unless an automatic discount with the same percentage exists in Discounts.

## C. Decisions waiting for you

- Answered 4 Dec, afternoon: euro prices; brown crocodile wallet 350€; the two brown wallet photos are two different wallets (belly and hornback). **To do in Shopify:** switch the store currency to EUR (Settings → Store details → Store currency, before the first order); the prices are already entered as 1450, 750, 450, 300, 350. To show them as "1.450€", set the money format to `{{amount_no_decimals_with_comma_separator}}€`. Stock is not tracked yet: tell me the quantities (or "one of each"). Tote and bowling bags are filed under Women, the backpack and wallets under Men; say if any should be in both. Crocodile is CITES-listed: keep the import/sale documents for every crocodile piece, and shipping outside the EU needs a re-export permit (check with the authority or a lawyer).
- Answered 4 Dec, night (03:24): refine the cart; day mode text readable; leaves on both sides; the bags photo on the bags tile and category; one subscribe form; a "don piton exotics" neon sign in fuchsia first on the home page, fading down into the page. The neon video from Higgsfield was not found, so the sign is built in code from the dp logo; say if you want the colour, size or wording changed (all three are settings of the "Neon sign" section).
- Answered 4 Dec: the python should slither back up when scrolling up; the garden in 3D with leaves over the page; a night / day switch, day after the daylight photo; the garden in the menu, blurred; fix "wallets & phone cases". Day mode is the Stone light design; say if you want it lighter or darker.
- Answered 3 Dec, late: text and Tenor Sans are right, keep them; garden photo as the site background; black surfaces at 80%; wider gaps between the category tiles; a more realistic python. A sharper garden (the photo is 1536 px wide, so it is slightly soft on large screens) would need a higher-resolution original or a paid upscale.
- Answered 2 Dec: Signature look, then the Stone direction (Yeezy-like, compact, scrolling python, a page per leather, copper and stitching as accents); Romanian and English; made-to-measure only as a separate custom order; cash on delivery offered; embossed pieces on their own page.
- **Made-to-measure orders:** before the customer confirms a custom order, tell them in writing (offer or email) that it cannot be returned under the 14-day right, because it is made to their specifications. The FAQ and the withdrawal page now say so; a lawyer should confirm the wording.
- **Cash on delivery:** turn it on in Settings → Payments → Manual payment methods. Refunds for it go by bank transfer; ask the customer for the account after a withdrawal, never through the website form.
- **Serif headlines:** optional proposal, visible on the GitHub preview ("Aspect" tab → Stone + serif). Say if you want it.
- **Hero tagline capitals**: the hero reads "Rare / by nature. / Scarce / by design." with capitals, while the menu, footer and empty cart use "rare by nature. scarce by design." in lowercase. Which one is the brand line?

## D. Text that was removed or emptied because it was a placeholder or an unconfirmed fact

Each item is hidden until you fill it in. The exact old wording of each is in `audit/pages.md` → "Removed or emptied text", so you can restore what is true.

- Withdrawal page: the return-shipping cost sentence, the made-to-measure exclusion, the cash-on-delivery clause, the return address.
- Contact page: the response time.
- About page: the skin origin and "partner workshops" sentences.
- FAQ answers: order change deadline, courier, payment methods, cash-on-delivery conditions, invoicing, who pays returns, made-to-measure exclusion, guarantee terms, skin origin, provenance documents, bespoke lead time and deposit, own-design policy. Delivery countries, delivery cost and payment methods now say "shown at checkout".
