# Founder inputs — what only you can supply or do

Updated 1 Dec 2026. Blockers first. "Theme editor" means Shopify admin → Online Store → Themes → Customize.

## A. Blockers (the store cannot open, or breaks the law, without these)

1. **Reactivate the Shopify store.** Shopify refuses API access ("resolve a billing issue or upgrade the plan"): https://admin.shopify.com/store/9pgvma-1i/access_account. Until then nothing can be set up or tested on Shopify itself.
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
9. **Products.** Add products, variants, prices, inventory and photos, and fill the `dp` fields: material, genuine-exotic yes/no, origin, care, dimensions, GPSR. Notes:
   - `donpiton.lowest_price_30d` must be a **money** metafield. A reduction is shown only when it is higher than today's price.
   - A product whose variants have different prices never shows a reduction.
   - Set every product's **vendor** to "don piton". It appears on the product page and in search-engine data.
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
22. **Languages.** Publish Romanian (default) and English. Translate the theme editor texts with Shopify's Translate & Adapt app; the withdrawal page, FAQ and story texts are section settings, so English visitors see Romanian until they are translated. Check that checkout, customer accounts and notification emails have Romanian text.
23. **Customer account pages branding** (Settings → Checkout → Customize): logo, background `#050505`, white text, Inter.
24. **Collections.** Put products into `runway`, `vault` and the capsule collections. In Theme settings → Shopping, choose the two collections the empty cart links to.
25. **Runway bundle discount.** Leave the "Bundle discount shown" setting at 0, unless an automatic discount with the same percentage exists in Discounts.

## C. Decisions waiting for you

- **Design look**: Actual, Maison, Semnătură or both. Compare them on the preview with the "Aspect" tab.
- **Languages at launch**: Romanian and English, or also French and Dutch.
- **Made-to-measure pieces**: do you sell any? If so, the exclusion from the right of withdrawal must be stated on those products before purchase.
- **Cash on delivery**: offered or not? It decides FAQ and withdrawal wording.
- **Hero tagline capitals**: the hero reads "Rare / by nature. / Scarce / by design." with capitals, while the menu, footer and empty cart use "rare by nature. scarce by design." in lowercase. Which one is the brand line?

## D. Text that was removed or emptied because it was a placeholder or an unconfirmed fact

Each item is hidden until you fill it in. The exact old wording of each is in `audit/pages.md` → "Removed or emptied text", so you can restore what is true.

- Withdrawal page: the return-shipping cost sentence, the made-to-measure exclusion, the cash-on-delivery clause, the return address.
- Contact page: the response time.
- About page: the skin origin and "partner workshops" sentences.
- FAQ answers: order change deadline, courier, payment methods, cash-on-delivery conditions, invoicing, who pays returns, made-to-measure exclusion, guarantee terms, skin origin, provenance documents, bespoke lead time and deposit, own-design policy. Delivery countries, delivery cost and payment methods now say "shown at checkout".
