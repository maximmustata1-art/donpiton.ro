# Audit — lane `pages` (content pages and system pages)

Auditor: lane `pages`, read-only. Date: 2026-11-30. Preview served on port 8815.
Method: every lane file read in full; callers/callees read (theme.liquid, dp-global.js, dp-footer.liquid withdrawal link, settings_schema trader block, locales). Rendered checks with Playwright/Chrome on the static preview at 320/390/1440 px, keyboard only, `reduced_motion="reduce"`, `java_script_enabled=False`, print media emulation. Shopify behaviour checked in shopify.dev docs (URLs in findings).

Severity: P0 blocks selling or breaks the law · P1 breaks a journey/feature or shows fake content · P2 visible defect or missing state · P3 polish.

---

## 1. File inventory

| File | Status | Reason |
|---|---|---|
| `sections/dp-page-story.liquid` | Needs completion | Invented business facts in defaults (partner workshops); English tagline without `lang`; autoplay loops without pause; focusable video controls inside `aria-hidden` under reduced motion. |
| `sections/dp-page-contact.liquid` | Needs completion | Placeholder default `response_promise`; `shop.name` shown as legal company name; no per-field errors / `aria-describedby`; name/phone/subject lost after server error; stale "both naming schemes" comment. |
| `sections/dp-page-faq.liquid` | Needs completion | `FAQPage` JSON-LD (brief says do not add) publishes invented facts; live region announces a bare number; search box shown without JS. |
| `sections/dp-page-guide.liquid` | Needs completion | Placeholder size-table default; empty tables would still render; tabs shown without JS; claim "every product states its real material" not guaranteed by data. |
| `sections/dp-page-withdrawal.liquid` | Broken | No-JS flow cannot be used properly (Enter bypasses confirmation; button dead); placeholders on a legal page; model form missing when no URL; bespoke exclusion written into legal text; no privacy notice; typed values lost after error; delivery-date field required. |
| `sections/dp-main-page.liquid` | Sound | — |
| `sections/dp-main-blog.liquid` | Sound (P3 polish) | Manual date instead of `time_tag`; hard-coded fallback "jurnal". |
| `sections/dp-main-article.liquid` | Needs completion | No comments form when `blog.comments_enabled?`; JSON-LD lacks author, offset format. |
| `sections/dp-password.liquid` | Needs completion | No visual (still/film) setting with fallback; "Don Piton" capitalised in consent default; English h1 without `lang`. |
| `templates/page.json` | Sound | — |
| `templates/page.about.json` | Needs completion | Invented facts ("Gențile și accesoriile sunt realizate de ateliere partenere", "atelierele partenere"). |
| `templates/page.contact.json` | Needs completion | `response_promise` placeholder. |
| `templates/page.faq.json` | Needs completion | 18 placeholders, several invented business facts / conditions. |
| `templates/page.guide.json` | Needs completion | 23 placeholders in size tables. |
| `templates/page.withdrawal.json` | Needs completion | `return_address` placeholder; `legal_text` not set so schema default (with 2 placeholders) renders. |
| `templates/blog.json`, `templates/article.json` | Sound | — |
| `templates/password.json` | Needs completion | "Don Piton" in consent text. |
| `templates/gift_card.liquid` | Sound (P3 polish) | Not renderable in preview (read only). Copy fallback silent; print hides dashed code border; expired card still shows code/QR. |
| `layout/password.liquid` | Sound | Has `content_for_header`, charset/viewport/robots noindex, meta snippet, font preloads, base+chrome CSS, global+chrome JS (chrome JS needed for `<dp-modal-details>`). `strings: {}` is fine (no toasts used). |
| `assets/dp-pages.css` | Needs completion | Print stylesheet incomplete (site header/footer print; white policy text prints white on white; white `strong`/links in prose); input underline 2.5:1; focus indicator relies on box-shadow (lost in forced colours); long words overflow policy pages at 320 px; `.dpg-ph` unused. |
| `assets/dp-pages.js` | Needs completion | No teardown on `shopify:section:unload`; duplicate scroll listeners on each `section:load`; FAQ live text; copy without fallback; hard-coded RO fallbacks. |

---

## 2. Findings

### PG-01 · P0 · Founder input — withdrawal acknowledgement on a durable medium is not sent
`sections/dp-page-withdrawal.liquid:5,174`, `assets/dp-pages.js:262-277`
What: Art. 11a(4) requires the trader to acknowledge receipt (content + date/time) on a durable medium without undue delay. `{% form 'contact' %}` emails the store only. The optional `ack_endpoint` posts a copy to an arbitrary "Formspree-style" service; the theme then shows „Ți-am trimis și o copie a cererii pe email…" if that service answers `2xx`. A `2xx` from such a service means "received", not "emailed to the submitter" (an auto-reply to the submitter is a separate, often paid, feature), so that sentence can be untrue. It also sends personal data to a third party from the browser.
Scenario: founder pastes a form-service URL without auto-reply; customer sees "we emailed you a copy" and gets nothing.
Verified: read; rendered (with empty endpoint the email line stays hidden — correct).
Fix: keep `ack_endpoint` but change the success line to a neutral, true statement unless the founder confirms the service emails the submitter; better, add a checkbox setting `ack_service_sends_copy` (label "The service above emails the customer a copy") and show `withdrawal.ack_email` only when both the setting is on and the response was OK. Founder input P0: set up the acknowledgement (auto-reply on the contact-form mailbox, Shopify Flow if it fits, or an app) — do not install anything. New setting in section schema only (lane-owned).

### PG-02 · P1 · Withdrawal flow does not work with JavaScript off; Enter key bypasses the confirmation step
`sections/dp-page-withdrawal.liquid:66,108-125`
What: Without JS, step 2 keeps its `hidden` attribute, so the only visible button („Continuă", `type="button"`) does nothing and the `<noscript>` says „Formularul necesită JavaScript". But pressing Enter in any input performs implicit submission through the hidden submit button: the form posts with `contact[Declaratie]`, `contact[Data trimiterii]` and `contact[body]` empty, without the customer ever seeing or pressing „Confirmați retragerea". Brief 9.3 requires the flow to work without JS (e.g. confirmation checkbox + confirmation button on the same form).
Scenario: JS-off user types name, presses Enter → POST to `/contact` sent with no declaration text (rendered: Playwright, `java_script_enabled=False`, observed `POST …/contact`).
Fix: render step 2's confirmation content in a no-JS-safe way: remove `hidden` from the step-2 panel in Liquid and let `DpWithdrawal.connectedCallback` hide it (it already sets `this.s2.hidden = true`). In the no-JS state show, under the fields: the declaration text (already rendered at line 120), a required checkbox `contact[Confirmare]` labelled with the declaration, and the submit button. Put the declaration into a real hidden input with a server-rendered value (`value="{{ s.declaration | strip_html | escape }}"`) instead of relying on JS. Make the „Continuă" button `hidden` in markup and unhide it in JS. Replace the noscript text (no longer true). The JS path stays as is.
New locale keys: `withdrawal.confirm_check` — ro „Confirm că vreau să mă retrag din contract, conform declarației de mai sus." / en "I confirm that I withdraw from the contract, as stated above."; `withdrawal.noscript` new text — ro „Verifică datele, bifează confirmarea și apasă „Confirmați retragerea”." / en "Check your details, tick the confirmation and press "Confirm withdrawal"."

### PG-03 · P1 · Customer-visible placeholders (`[de completat]`) — full list
Brief 4.3. Verified: read + rendered (`grep -c` on built pages: FAQ, guide, contact, withdrawal all show them). JSON templates win over schema defaults; where a key is absent from the template (withdrawal `legal_text`) Shopify uses the schema default, which the preview also shows.
Fix types: (a) hide-when-empty + empty the default; (b) reword so it is true without the fact; (c) remove the block from the template and list as founder input.

**Withdrawal (legal page — treat as P1 with legal review)**
| # | File:line | Text around it | Missing fact | Fix |
|---|---|---|---|---|
| W1 | `templates/page.withdrawal.json:11`; schema default `dp-page-withdrawal.liquid:166` | „Adresa de retur: [de completat: adresa de retur]" | return address | (a) Empty both the template value and the schema default. The element already hides when blank (line 38). Founder input: Theme editor → Retragere page → Return address. |
| W2 | schema `legal_text` default `dp-page-withdrawal.liquid:162` | „Costul direct al returnării: [de completat]." | who pays return shipping and how much | (c) Remove that sentence from the default and set `legal_text` explicitly in `page.withdrawal.json`. Tell the founder: under OUG 34/2014 art. 14 the consumer bears the direct return cost only if informed beforehand; if the text says nothing, the trader bears it. Founder input (legal review). |
| W3 | same, „Excepții" paragraph | „…personalizate în mod clar (piese bespoke), precum și celorlalte situații prevăzute de lege. [de completat: confirmă excepțiile aplicabile]" | which art. 16 exceptions apply | (c) Remove the bracket and the words „(piese bespoke)"; see PG-05. Proposed neutral wording (for the lawyer): ro „Excepții. Dreptul de retragere nu se aplică în situațiile prevăzute la art. 16 din OUG nr. 34/2014." en "Exceptions. The right of withdrawal does not apply in the cases listed in Article 16 of Government Emergency Ordinance 34/2014." |

**Contact**
| # | File:line | Text | Missing fact | Fix |
|---|---|---|---|---|
| C1 | `templates/page.contact.json:13`; schema default `dp-page-contact.liquid:178` | „Răspundem în [de completat] zile lucrătoare." | response time | (a) Empty both; row already hides when `response_promise` and `hours` are blank (line 131). Founder input: Theme editor → Contact → Response-time promise. Change `info` to "Leave empty to hide. Only a promise you can keep." |

**FAQ (`templates/page.faq.json`, 18 occurrences)**
| # | Block | Text | Missing fact | Fix |
|---|---|---|---|---|
| F1 | b3 | „…încercăm să facem modificarea. Termen limită: [de completat]." | deadline to change/cancel | (b) delete the last sentence. Founder input (optional). EN keep matching via Translate & Adapt. |
| F2 | b6 | „Începem cu România. Livrarea în Belgia, Olanda și Franța: [de completat]." | shipping countries | (b) replace answer: ro „Țările în care livrăm apar la finalizarea comenzii, când introduci adresa de livrare." en "The countries we deliver to are shown at checkout when you enter your delivery address." (true from Shopify shipping zones). Also removes the unverified "Începem cu România". |
| F3–F4 | b7 | „Termen de livrare: [de completat]. Cost: [de completat]. Costul exact apare la finalizarea comenzii…" | delivery time, shipping price | (b) answer: ro „Costul și opțiunile de livrare apar la finalizarea comenzii, înainte de plată." en "Delivery options and cost are shown at checkout, before you pay." Delivery time = founder input (also required pre-contract information; belongs in the shipping policy). |
| F5 | b8 | „Curier: [de completat]." | courier | (b) delete the sentence; keep „După expediere primești un email cu numărul de urmărire." (Shopify shipping-confirmation default — still a founder check). |
| F6–F8 | b11 | „Card bancar: [de completat: rețelele acceptate]. Ramburs…: [de completat: disponibil sau nu]. Alte metode: [de completat]." | payment methods, COD | (b) ro „Metodele de plată disponibile apar la finalizarea comenzii." en "The available payment methods are shown at checkout." |
| F9 | b14 | „[de completat: condiții, costuri, limite]." | COD conditions | (c) remove block b14 (and from `block_order`). Founder input: is cash on delivery offered? |
| F10 | b15 | „Da. Factura se trimite pe email. [de completat]" | invoicing process | (c) remove block (the "sent by email" claim is itself unverified). Founder input. |
| F11 | b18 | „[de completat], conform Termenilor și condițiilor." | who pays returns | (c) remove block. Founder input (same as W2). |
| F12 | b19 | „…până la primirea produselor sau a dovezii expedierii. [de completat: verificat de jurist]" | legal sign-off note | (b) delete the bracket only; the remaining text mirrors OUG 34/2014 art. 13(1),(3). Flag for legal review in founder list. |
| F13 | b20 | „…Îți spunem acest lucru înainte de confirmarea comenzii. [de completat: verificat de jurist]" | whether bespoke goods are excluded | (c) remove block b20 pending the founder's answer (brief 9.3: no exclusion written by us). |
| F14 | b21 | „Condiții și termene: [de completat]." | guarantee terms | (b) delete the sentence; the legal 2-year guarantee is covered by `settings.legal_guarantee_text` elsewhere. |
| F15 | b30 | „Documente disponibile la cerere: [de completat]." | origin/CITES documents | (c) remove block b30 entirely (also PG-04: unverified permit claim). |
| F16–F17 | b36 | „Termen: [de completat]. Preț: stabilit de la caz la caz. Avans: [de completat]." | bespoke lead time, deposit | (c) remove block. Founder input. |
| F18 | b37 | „[de completat]" | own-design policy | (c) remove block. Founder input. |

**Guide (`templates/page.guide.json`, 23 occurrences + schema default 9)**
| # | Block | Text | Missing fact | Fix |
|---|---|---|---|---|
| G1 | b1 (15) | „XS…XL \| [de completat] \| [de completat] \| [de completat]" | body measurements per size (cm) | (a) Theme: in `dp-page-guide.liquid` skip any body row whose data cells are all blank, and skip the whole `.dpg-sizeblock` when no data row remains (wrap the table in a `capture` and test a `has_rows` flag). Empty the `table` values in the template to just the header line, and set the schema default `dp-page-guide.liquid:187` to the header line only. Founder input: Theme editor → Guide → Size table blocks. |
| G2 | b2 (6) | „S/M/L \| [de completat] \| [de completat]" | belt lengths (cm) | (a) as G1. |
| G3 | b3 (2) | „[de completat] \| [de completat]" | watch strap width/length (mm) | (a) as G1. |
| G4 | — | Sizes tab with no tables left | — | When no size_table block renders, also hide the „Mărimi" tab button and panel (and `sizes_howto` is still useful — keep panel if `sizes_howto` set). Keep the deep-link ids stable. |

Also: `assets/dp-pages.css:84` `.dpg-ph` (comment: "placeholders stay visible to the owner") is unused anywhere — delete it. `dp-page-faq.liquid:135` schema `info` tells the founder to *use* `[de completat]` — change to "Leave the answer empty to hide the question." and add `{%- if block.settings.answer == blank -%}{%- continue -%}` style hiding for items (and groups left empty).

### PG-04 · P1 · Invented business facts and claims in content defaults (brief 3.4)
Verified: read; JSON-LD rendered (16 questions published).
- `templates/page.faq.json` b4: „Da. Multe piese sunt unicate sau în serii foarte mici, iar stocul afișat este cel real." — scarcity claim not tied to data. Fix (c): remove block, or (b) ro „Da. Stocul afișat vine direct din inventarul magazinului." en "Yes. The stock shown comes straight from the store's inventory." (true by Shopify mechanics).
- b9: „Verifică coletul la primire, în prezența curierului, și scrie-ne în aceeași zi…" — a same-day reporting condition beyond law (legal guarantee runs 2 years, OUG 140/2021). Fix (b): ro „Dacă coletul sosește deteriorat, scrie-ne cu fotografii ale coletului și ale produsului." en "If your parcel arrives damaged, write to us with photos of the parcel and the product."
- b12 and b2 „Prețurile afișate includ TVA" — depends on tax settings (9.4). Founder check; if kept, fine.
- b28 / about b4: „Din Indonezia și Malaezia, de la un furnizor cu care lucrăm direct." — site-wide origin statement; true per brief for exotic skins but also reads onto embossed cowhide. Founder confirmation; suggest "Pieile exotice provin din…".
- b29 / about b4 / story schema default step 3: „Unele piese sunt realizate de ateliere partenere", „Gențile și accesoriile sunt realizate de ateliere partenere", „Piesa este confecționată de atelierele partenere" — brief 3.3 says bags/accessories arrive ready-made from the supplier; "partner workshops" is not a founder fact. Founder input; until confirmed, (b) remove the sentence in about b4 and change step_3_text to ro „Piesa este realizată și ajunge la tine." en "Your piece is made and delivered to you."
- b30: „…informațiile de origine legală (inclusiv documentele aplicabile) sunt indicate în pagina produsului." — permit/provenance statement (forbidden unless supplied). Remove (F15).
- b13: „…datele complete ale cardului nu sunt stocate de don piton." — true with Shopify Payments; low risk, keep.
- b15, b20, b35 („Revenim cu o propunere"), b36 — invented processes; see table.
- `templates/page.guide.json` `compare_footer` and FAQ b23/b31: „fiecare produs își indică în pagină materialul real" — only true when every product's material field is filled; the theme shows no claim when empty (by design). Founder input: fill material on every product, or soften to „își indică materialul în pagina sa, iar pielea bovină presată este numită ca atare".
- `sections/dp-page-contact.liquid:168` intro „Fiecare mesaj este citit de o persoană." — a service promise; founder to confirm (P3).
- `sections/dp-page-withdrawal.liquid:162,168` „pentru plata ramburs te vom contacta separat" / no-bank note mention cash on delivery, which may not be offered. Founder input; if COD is not offered, delete those clauses.

### PG-05 · P1 · Bespoke exclusion written into the legal text without product data
`sections/dp-page-withdrawal.liquid:162` (Excepții), FAQ b20.
Brief 9.3: do not write any exclusion; ask the founder. Fix: as W3/F13. Founder question: does the store sell made-to-measure items? If yes, the exclusion must be stated on those products before purchase (product metafield), not site-wide.

### PG-06 · P1 · Model withdrawal form absent unless a file URL is set; legal text references it
`sections/dp-page-withdrawal.liquid:31-37,162`
The text says „prin formularul-tip de mai jos", but when `model_form_url` is blank customers see nothing (only the editor sees a reminder). Brief: keep the model form on the page. Fix: render the OUG 34/2014 Annex 1 part B model form as text inside a `<details class="dpg-q">` under the legal text (always present), from a new richtext setting `model_form_text` whose default is the annex text with the trader fields filled from `settings.legal_company_name`, `legal_address`, `legal_email` (each omitted when blank). Keep the download link when a URL exists. Flag the text for legal review. Verified: read + rendered (no model form visible in preview).

### PG-07 · P2 · Withdrawal: required "date received" field and lost values after a server error
`sections/dp-page-withdrawal.liquid:91-105`
- Art. 11a(2) needs only name, contract identification and the email for confirmation (docs/secondary sources: e.g. https://vbb.com/wp-content/uploads/2026/06/8-06-26-The-online-withdrawal-button.pdf, https://www.ecija.com/en/news-and-insights/nuevas-reglas-de-la-ue-relativas-al-desistimiento-en-los-contratos-celebrados-a-traves-de-interfaces-en-linea/). `Data primirii` is `required`. Fix: drop `required` from the date (mark „(opțional)" like the reason); keep the late-note logic (only when a date is given). Products may stay required as contract identification (partial withdrawal), or make it optional with the hint „lasă gol dacă te retragi din toată comanda".
- After `form.errors`, order number, date, products and reason are empty again (no `value`), and name/email fall back to customer data only. Fix: persist step-1 values in `sessionStorage` on submit (same key already used) and restore them in `connectedCallback` when `form.errors` is present (add `data-errors="true"` to `<dp-withdrawal>`). For email use `form.email`.
- Errors are a summary only, not linked to fields. Reuse the contact pattern (PG-09).
Verified: read.

### PG-08 · P2 · Withdrawal form has no privacy notice
`sections/dp-page-withdrawal.liquid:107-110` — brief 9.7. Fix: add the existing contact pattern before the actions of step 2 (and in no-JS step): `{% if shop.privacy_policy != blank %}{{ 'contact.form.privacy_html' | t: link: shop.privacy_policy.url }}{% else %}{{ 'contact.form.privacy_plain' | t }}{% endif %}` in `<p class="dpg-form__fine">`. If an `ack_endpoint` is set, add `withdrawal.privacy_service` ro „Pentru copia pe email, datele sunt trimise și furnizorului nostru de formulare, descris în politica de confidențialitate." en "To email you a copy, your details are also sent to our form provider, described in the privacy policy."

### PG-09 · P2 · Contact form: errors not attached to fields; name/phone/subject not kept; empty subjects dead-ends
`sections/dp-page-contact.liquid:46-92`
- Errors only in a summary list. Brief 8.8: next to the field, linked with `aria-describedby`. Fix: under each field `{% if form.errors contains 'email' %}<p class="dpg-field__err" id="dp-c-email-err">{{ form.errors.translated_fields['email'] | capitalize }} {{ form.errors.messages['email'] }}</p>{% endif %}` and `aria-describedby="dp-c-email-err"` on the input (`.dpg-field__err` already exists in CSS). Same for body, name.
- `form.name` and `form.phone` are not properties of the contact form object (docs: https://shopify.dev/docs/api/liquid/objects/form — `name` is exclusive to the product form, `phone` to customer_address), so typed name/phone and the chosen subject are lost after an error. Fix: small JS in `dp-pages.js` saving `#dp-contact-form` field values to `sessionStorage` on submit and restoring them when an error alert is present.
- `subjects` blank ⇒ a `required` `<select>` with only a disabled option ⇒ form can never be sent. Fix: render the subject field only when at least one option exists.
- Required fields are not marked; optional ones are („(opțional)"). Accepted WCAG technique; brief asks required marked in text — orchestrator decision. If wanted: `contact.form.required` ro „obligatoriu" / en "required".
Verified: read; docs.

### PG-10 · P2 · Contact: store name shown as legal company name; stale comment
`sections/dp-page-contact.liquid:3,10,144` — `t_company = settings.legal_company_name | default: shop.name` prints „Societate: don piton" (rendered) when the legal name is empty, presenting a brand as the legal entity. Fix: `assign t_company = settings.legal_company_name` (no fallback); hide the whole `.dpg-trader` block when all six values are blank. The comment "Both naming schemes are tried" is stale: the code reads only `settings.legal_*`, and `config/settings_schema.json:106-136` defines only `legal_*` (no other scheme exists anywhere in the theme) — no dead code, just delete the sentence. Same `| default: shop.name` in copyright lines (`dp-password.liquid:123`, `gift_card.liquid:109`) is acceptable for a © line.

### PG-11 · P2 · FAQ structured data
`sections/dp-page-faq.liquid:80-105`
Valid JSON (parsed in browser: 16 `Question`s; empty `mainEntity` possible when every answer is skipped). It skips `[de completat` answers correctly but publishes the invented facts in PG-04 to search engines. Brief 8.8 says not to add it. Fix: delete the JSON-LD block (and the header comment line 4). If kept, at least omit the script when no question qualifies.
Verified: rendered.

### PG-12 · P2 · Print stylesheet incomplete (withdrawal acknowledgement, policies)
`assets/dp-pages.css:463-470`, theme-wide.
- Printing the acknowledgement also prints the site header, footer and the toast (rendered: `dp-header`, `footer.dp-footer`, `#dp-toast` `display:block` in print).
- Policy pages: print sets `body` white but `.shopify-policy__container` text stays `rgba(255,255,255,.72)` and headings `#fff` ⇒ blank page (rendered print emulation).
- `.dpg-prose strong`, `.dpg-prose a`, `.dpg-form__fine a` stay `#fff` ⇒ invisible in print.
Fix (in dp-pages.css print block): `dp-header, .dp-header, .dp-footer, #dp-toast, .dp-skip, dp-cart-drawer, .dp-cart-drawer { display:none !important }` (selector names to be confirmed with the chrome lane; propose the shared part for dp-base); `.shopify-policy__container, .shopify-policy__container * { color:#000 !important }`; `.dpg-prose strong, .dpg-prose a, .dpg-form__fine a, .dpg-prose h2, .dpg-prose h3 { color:#000 }`; `.dpg-ack { break-inside: avoid }`; consider printing URL after policy links (`a[href^="http"]::after{content:" (" attr(href) ")"}`).

### PG-13 · P2 · Policy pages overflow at 320 px on long words/URLs
`assets/dp-pages.css:422-450` — test page with real policy markup (`/tmp/pages/pol.html`): a long URL inside a paragraph makes `html` scroll 502 px wide at 320 px. Fix: `.shopify-policy__body { overflow-wrap: anywhere; }` (same for `.dpg-prose`). Headings, lists, links, tables otherwise read well (text 10.4:1; tables scroll in `display:block` wrapper). Table scroll wrapper is not focusable (Chrome ≥130 makes scrollers keyboard-focusable; Safari does not) — P3, cannot add `tabindex` to Shopify-rendered markup; accept.
Verified: rendered (copy in /tmp).

### PG-14 · P2 · Contrast of form field edges; focus indicator in forced colours
`assets/dp-pages.css:221-231`
- Input/select/textarea underline `rgba(255,255,255,.3)` on #050505 = 2.53:1 (< 3:1, WCAG 1.4.11). Fix: `.4` (3.71:1, same value as ghost-button border).
- `:focus { outline:none; box-shadow… }` — box-shadow is removed in `forced-colors: active`, leaving no focus indicator. Fix: add `@media (forced-colors: active) { .dpg-input:focus, .dpg-select:focus, .dpg-textarea:focus { outline: 2px solid CanvasText; } .dpg-tab[aria-selected="true"] { outline: 2px solid Highlight; } .dpg-check input:checked::after { background: CanvasText; } }`.
- Placeholder text `.42` = 4.0:1; the FAQ placeholder carries examples — raise to `.5` (P3).
Verified: computed.

### PG-15 · P2 · Autoplaying loops with no pause control; focusable controls under aria-hidden
`sections/dp-page-story.liquid:19-21,79`; `assets/dp-pages.js:85-92`
Hero and media-block videos autoplay and loop with `controls:false` and no pause button (WCAG 2.2.2) when reduced motion is off. With reduced motion, JS sets `controls = true` on the hero video, which sits inside `aria-hidden="true"` ⇒ focusable controls hidden from assistive tech (rendered: paused+controls). Fix: under reduced motion pause and keep `controls` off for videos inside `[aria-hidden]` (show poster still); otherwise add the existing site pause-toggle pattern if one exists in dp-global/dp-home (check with home lane) — else proposal.

### PG-16 · P2 · Article comments missing
`sections/dp-main-article.liquid` — no `{% form 'new_comment', article %}`, no comment list, no moderation message. Brief 8.9. Fix: when `blog.comments_enabled?`, render `article.comments` (paginated), then the form with `comment[author]`, `comment[email]`, `comment[body]`, labels, `form.errors` per field, and after posting `form.posted_successfully?` + `blog.moderated?` message. Keys: `blog.comments.title` „Comentarii"/"Comments"; `blog.comments.name` „Nume"/"Name"; `blog.comments.email` „Email"/"Email"; `blog.comments.body` „Comentariu"/"Comment"; `blog.comments.submit` „Trimite comentariul"/"Post comment"; `blog.comments.moderated` „Mulțumim. Comentariul tău apare după ce este aprobat."/"Thank you. Your comment will appear once it is approved."; `blog.comments.posted` „Mulțumim. Comentariul tău a fost publicat."/"Thank you. Your comment has been posted."; `blog.comments.count` (one/few/other) „{{ count }} comentariu" / „{{ count }} comentarii" / „{{ count }} de comentarii" — en "{{ count }} comment"/"{{ count }} comments". Plus the privacy line (PG-08 pattern).

### PG-17 · P2 · Password page visual missing
`sections/dp-password.liquid` — brief 8.9: visual (still or film) from section settings with graceful fallback; only the dot grid exists. Fix: add `image_picker` `visual_image` and `video` `visual_video` settings; render behind `.dp-password__main` like `.dpg-hero__media` (decorative, `alt:""`, muted, `playsinline`, paused/poster under reduced motion); fallback = current dot grid. Styles go in dp-chrome.css (chrome lane owns it).

### PG-18 · P2 · English text on Romanian pages without `lang`
`page.about.json` heading „rare by nature. scarce by design." (h1), „1 of 1" (`dp-page-story.liquid:117`, FAQ b32 question), `dp-password.liquid:64` h1, `gift_card.liquid:109` tagline, „LZRD Collection". Rendered: h1 inherits `lang="ro"`. Fix: setting-driven text can't be auto-detected; add a `checkbox` `heading_is_english` (default true for story/password) and output `lang="en"` on the h1. Note `dp-pages.js` initScramble rebuilds the h1's children — put `lang` on the h1 element itself so it survives. For the tagline in the gift-card footer wrap in `<span lang="en">`. „1 of 1" in `dpg-one__num`: `lang="en"`.

### PG-19 · P3 · FAQ search widget
`assets/dp-pages.js:159-170`, `dp-page-faq.liquid:36-41`
Live region announces a bare number („3"). Fix: use `faq.results_count` with plural forms — ro one „{{ count }} întrebare găsită", few „{{ count }} întrebări găsite", other „{{ count }} de întrebări găsite"; en one "{{ count }} question found", other "{{ count }} questions found" — passed via `data-` attributes on `<dp-faq>`. Clearing the query leaves auto-opened answers open (rendered) — close those the filter opened. Search box is shown without JS and does nothing — add `hidden` and unhide in `connectedCallback`. CTA fallback label `'Retragere din contract'` hard-coded (line 74) — use `'withdrawal.type_value' | t`.

### PG-20 · P3 · Guide tabs without JS and under reduced motion
`dp-page-guide.liquid:25-29`, `dp-pages.css:300-301`
Without JS the tab buttons show and do nothing (role=tab without behaviour). Under reduced motion `.dpg-js` is never added (initReveal returns early), so the no-JS panel titles also show next to working tabs (rendered). Fix: add `dpg-js` to `<html>` at the top of the script regardless of motion, hide `.dpg-tabs__list` unless `.dpg-js`/`html.js`. Fixed ids `marimi/ingrijire/autentic` duplicate if the section is added twice (P3). Comparison table renders an empty header-only table when no compare_row blocks exist — wrap in a `has_rows` check. Guide watch-strap sizes in mm vs brief "use centimetres" — mm is the norm for strap width; orchestrator decision.

### PG-21 · P3 · dp-pages.js theme-editor robustness
`assets/dp-pages.js:63-82,126,157,315`
`initDrift` adds new `scroll`/`resize` listeners on every `shopify:section:load` (never removed); no `shopify:section:unload` teardown; `DpTabs`/`DpFaq` add `hashchange` listeners with no `disconnectedCallback`; reveal IntersectionObservers never disconnected. Fix: keep one drift controller (re-query words on load, single listener), add `disconnectedCallback` removing listeners, and handle `shopify:block:select` to open the selected FAQ `<details>`/guide tab (brief 8.12). `initCopy` (article) silently does nothing when clipboard is refused — fall back to selecting text and showing the URL; fallback string `'Copiat'` hard-coded → pass `blog.copied` always (it is) and drop the literal.

### PG-22 · P3 · Blog/article polish
`dp-main-blog.liquid:12,39,52`; `dp-main-article.liquid:101,145-156`
Dates printed manually instead of `{{ article.published_at | time_tag: format: 'date' }}` (brief); eyebrow fallback `'jurnal'` hard-coded (use a locale key `blog.eyebrow`); Article JSON-LD dates use `%z` (`+0200`, ISO 8601 basic offset); common validators accept it, so keep unless a validator complains; add `"author": {"@type":"Organization","name": shop.name}`. Image fallback: card keeps the dark `#0d0d0d` 4:5 box — acceptable empty state.

### PG-23 · P3 · Gift card
`templates/gift_card.liquid`
- Copy: `clipboard.writeText(...).then(...)` has no `.catch` (unhandled rejection, no feedback); the selection fallback gives no message. Fix: on failure select `#DpGiftCode` and toast `general.gift_card.copy_manual` ro „Selectat. Copiază codul manual." en "Selected. Copy the code manually."
- Expired/disabled: code, copy button and QR still show — hide QR and copy for unusable cards.
- Print: `.dp-gift__code-value` dashed border is white ⇒ invisible; `.dp-label` colours not reset. Fix: `@media print { .dp-gift__code-value { border-color:#000 } .dp-label { color:#000 } }`.
- QR: Dawn passes `correctLevel: QRCode.CorrectLevel.H` and alt text; qrcode.js sets `title` to the identifier — acceptable.
Everything else matches brief 8.9 (shop.url links, asset_url, format_code, money, expiry, states, `shopify_asset_url` QR, `pass_url`, print button, layout none + `content_for_header`).

### PG-24 · P3 · Brand-name spelling and copy consistency
Customer-facing variants that are not lowercase „don piton":
- `sections/dp-password.liquid:168` and `templates/password.json:12` consent: „…emailuri de la Don Piton…" → „don piton".
- `locales/ro.default.json` and `locales/en.json` `footer.newsletter.consent` (line 103): „Don Piton" → „don piton" (shared file — orchestrator).
- `shop.name` is printed in the gift-card title, logo `aria-label`, Article JSON-LD publisher and © lines — founder input: Shopify admin store name should be „don piton".
Diacritics: no cedilla ş/ţ in any lane file (checked). Quotes: „…” used correctly. Address form: consistent "tu" everywhere; the formal „Confirmați retragerea" / „Retrageți-vă din contract aici" are the legally prescribed labels (see Could not verify) — intentional. Minor: `contact.details.new_tab` „se deschide într-o filă nouă" vs `general.new_window` „(se deschide într-o fereastră nouă)" — unify.

### PG-25 · P3 · Withdrawal details
- Order field `placeholder="#1001"` is a sample value — if order names use another prefix it misleads; replace with hint text key `withdrawal.order_hint` ro „Îl găsești în emailul de confirmare a comenzii." en "You'll find it in your order confirmation email."
- Acknowledgement timestamp is the browser's local time without a time zone; server fallback uses shop time without seconds. Add the time-zone offset (`%z` in Liquid; `Intl.DateTimeFormat().resolvedOptions().timeZone` in JS).
- Inline `style=""` on headings/textarea (lines 76,105,116) — move to classes (CSS hygiene).
- `data-email="{{ customer.email }}"` duplicates the field `value` — harmless.

---

## 3. Verified sound

- Withdrawal JS path: step 1 → „Continuă" validates natively, step 2 shows a read-only summary (`textContent`, HTML in input shown as text, not parsed), focus moves to the step heading, `aria-current="step"` on the indicator, late note after 14 days, „Modifică datele" returns to step 1, submit stores summary + timestamp, step 3 shows content, declaration, date/time, print button; email-copy line stays hidden without endpoint. No console errors. (rendered)
- Withdrawal: no bank details requested; reason optional and labelled; name/email prefilled from `customer` (no double entry); declaration and confirmation button wording come from settings; footer link label `footer.withdrawal` = „Retrageți-vă din contract aici" / "Withdraw from the contract here", link falls back to `/pages/retragere`. (read)
- Shopify field names `contact[name]`, `contact[email]`, custom `contact[...]` keys and `contact[body]` are valid for `{% form 'contact' %}` (docs: https://shopify.dev/docs/storefronts/themes/customer-engagement/add-contact-form). The `ack_endpoint` request has an 8 s abort timeout and never blocks the Shopify submission. (read/docs)
- Contact: visible labels, `autocomplete` name/email/tel, `type=email`, success alert `role=status` + focus via `data-dp-focus`, error summary with links to fields, privacy line with policy link (plain fallback), details hide when empty, WhatsApp/Instagram open-in-new-tab announced, no captcha. (read/rendered)
- FAQ: native `<details>/<summary>`, group nav, deep links open the targeted question, `hidden` respected (`.dpg [hidden]`), empty state, JSON-LD parses. (rendered)
- Guide: tabs with roving tabindex, arrows/Home/End, hash deep links; size tables have `<caption>`, `scope="col"`/`scope="row"`, focusable labelled scroll region (`role=region`, `tabindex=0`, `aria-label`), scroll works at 390 px (460 vs 358 px). Comparison table stacks with `data-label` on phones. (rendered)
- Story: every block renders without its image (media block hidden on live when empty, placeholder only in editor); hero image `alt=""`; media alt = alt setting or caption. The `<img>` without alt reported on `/pages/despre/` is the fallback `<img>` that Shopify's own `video_tag` emits inside `<video>` (docs example: https://shopify.dev/docs/api/liquid/filters/video_tag) and the preview reproduces it; it is not rendered by browsers and here sits inside `aria-hidden` — not a theme defect. No founder-centred copy. (rendered/docs)
- Password: `{% form 'customer' %}` with `contact[email]`, hidden `contact[tags]` = `newsletter,prelaunch`, unticked required consent with privacy link, success/error states with `aria-describedby`; `storefront_password` form inside `<details>` modal opens on error; keyboard: summary → Enter opens, focus to password input, Tab trapped, Escape closes and returns focus to summary. (rendered)
- Blog: paginate + parts with `aria-current`, newer/older, tag chips with `aria-current`, empty state, excerpt fallback, image alt fallback to title. Article: title, date, cover, content, tags, back link, Article JSON-LD valid shape. (read/rendered)
- No horizontal overflow at 320 px and 1440 px on all lane pages; tap targets ≥ 24 px (except inline/standalone small links that pass by spacing); no console errors or warnings; reduced motion: no reveal, scramble, drift; videos paused. (rendered)
- `dp-pages.css`/`dp-pages.js` are loaded by every section that uses `.dpg-` classes (story, contact, FAQ, guide, withdrawal, main-page, blog, article); policy pages get `dp-pages.css` via `request.page_type == 'policy'` in `layout/theme.liquid:40` (valid value per https://shopify.dev/docs/api/liquid/objects/request). The `dpg-` id in `dp-home-hero.liquid` is an SVG gradient id, not a class. Policy pages need no JS. (read/rendered)
- Glass has `@supports not (backdrop-filter)` fallback; text contrast: body `.72`/`.68` ≈ 10.4/9.3:1, labels `.58` ≈ 6.9:1. `@font-face` all `font-display: swap`. (computed/read)

## 4. Could not verify

- Romanian legal labels: „Retrageți-vă din contract aici" is confirmed as the transposed wording by press coverage of OUG 18/2026 (https://www.puterea.ro/noi-reguli-pentru-comercianti-greenwashing-ul-si-alte-practici-inselatoare-sanctionate-mai-dur/). The exact confirmation label „Confirmați retragerea" could not be confirmed from the official text (legislatie.just.ro / Monitorul Oficial not reachable in search); the directive's "confirm withdrawal or equivalent" is confirmed by several law-firm summaries (e.g. https://www.loyensloeff.com/de/insights/news--events/news/new-eu-rules-on-withdrawing-from-online-contracts/). Lawyer to confirm.
- Real Shopify behaviour of the posted contact form (errors, `?contact_posted=true`, spam challenge) — store unreachable; preview fakes POSTs.
- Whether Shopify accepts a contact submission with empty `contact[body]` (no-JS Enter case).
- Gift card page — not built by the preview; reviewed by reading only.
- Double opt-in for marketing emails, published Romanian checkout/notification translations — store unreachable (founder inputs).
- Theme-editor events (`section:load/unload`, `block:select`) — no editor available.
- Policy pages with real Shopify policy HTML (preview policies contain only `<p>`/`<em>`); tested with a synthetic page in /tmp.

## Founder inputs from this lane
P0: withdrawal acknowledgement email (PG-01). Legal review: withdrawal text, model form, return-cost rule, exceptions, FAQ refund/defect answers (PG-03, PG-05, PG-06). Return address; response time; delivery times/countries/costs (shipping policy); payment methods incl. cash on delivery; invoicing; bespoke offer, lead time, deposit, own designs; whether made-to-measure goods are sold; "partner workshops" fact; skin origin wording; size measurements (cm); material filled on every product; store name „don piton"; double opt-in.

## 5. Proposals (not to build without approval)
- Pause/play control for the story hero film (if no existing pattern) — WCAG 2.2.2.
- Replace the third-party `ack_endpoint` with a Shopify Flow/app-based acknowledgement once the founder chooses one.

---

## Build phase — what was done (1 Dec 2026)

### Status per finding
- PG-01 fixed: new checkbox `ack_service_sends_copy`; the "copy emailed" line shows only when it is on, an endpoint is set and the service answered OK.
- PG-02 fixed: the review panel and confirmation button render without JS, with a required confirmation checkbox. The Continue/Edit/Print buttons appear only with JS. The declaration and body are filled on the server, so Enter can no longer post without confirmation.
- PG-03 fixed: no `[de completat]` remains in lane files (W1, W2, W3, C1, FAQ, G1–G4 as decided). Empty FAQ answers are hidden; a group with no visible question is hidden with its chip; in the editor the question still shows with `general.editor.empty_hidden`. Empty richtext in JSON is `""` (shopify.dev: richtext returns an empty value when nothing is entered).
- PG-04 and PG-05 fixed as decided (the removed text is listed below).
- PG-06 fixed: model form (OUG 34/2014 Annex 1 B) in a `<details>`, from the richtext setting `model_form_text`. The „Către:" line comes from `settings.legal_*`, each part omitted when blank. The download link is kept when a URL is set.
- PG-07 fixed: date and products are optional (new `products_hint`); values are kept after an error (sessionStorage draft).
- PG-08 fixed. PG-09 fixed: per-field errors with `aria-describedby`, a required-fields note, the subject field is hidden when no subjects exist, and drafts are kept. PG-10 fixed (no `shop.name` fallback; the trader block is hidden when empty; the stale comment is removed). PG-11: FAQ JSON-LD deleted.
- PG-12: the dp-pages part is done (reveal forced visible, ack break-inside, legal and steps hidden in print).
- PG-13 and PG-14 fixed (overflow-wrap; field edge .4; placeholder .5; forced-colours block).
- PG-15 fixed with `data-dp-loopvideo`; the reduced-motion `controls` code is deleted.
- PG-16 fixed: comments built.
- PG-17 fixed: `visual_image`/`visual_video` settings and markup; the CSS is in `/tmp/pages-password.css`.
- PG-18 fixed (`heading_is_english` on story h1, password h1, 1-of-1; `lang="en"` on the gift-card tagline).
- PG-19 to PG-25 fixed. Exceptions: duplicate tab ids if the guide section is added twice (not fixed, P3). The FAQ answers stay Romanian content (English goes through Translate & Adapt).

### Removed or emptied text (verbatim; for the founder to restore what is true)
- Withdrawal `legal_text`: „Costul direct al returnării: [de completat]." removed. The sentence „Dreptul de retragere nu se aplică produselor confecționate după specificațiile tale sau personalizate în mod clar (piese bespoke), precum și celorlalte situații prevăzute de lege. [de completat: confirmă excepțiile aplicabile]" was replaced by „Dreptul de retragere nu se aplică în situațiile prevăzute la art. 16 din OUG nr. 34/2014." The ending „…cu excepția cazului în care ai convenit altfel; pentru plata ramburs te vom contacta separat." was replaced by „…cu excepția cazului în care ai convenit în mod expres altfel."
- Withdrawal `no_bank_note`: „; dacă ai plătit ramburs, te contactăm separat." removed. `return_address`: „[de completat: adresa de retur]" emptied.
- Contact `response_promise`: „Răspundem în [de completat] zile lucrătoare." emptied.
- About b4: „Pieile vin din Indonezia și Malaezia, de la un furnizor cu care lucrăm direct. Gențile și accesoriile sunt realizate de ateliere partenere." removed, and „iar originea fiecărei piese este indicată în pagina ei" became „iar eticheta apare în pagina produsului". About b13 / story default step 3: „Piesa este confecționată de atelierele partenere și ajunge la tine." became „Piesa este realizată și ajunge la tine."
- Guide `compare_footer`: „fiecare produs își indică în pagină materialul real, inclusiv atunci când este piele bovină presată" became „fiecare produs își indică materialul în pagina sa, iar pielea bovină presată este numită ca atare". Size-table cells: all „[de completat]" emptied (b1 XS–XL, b2 S–L, b3 one row).
- FAQ (old answer, then the change):
  - b3 „Termen limită: [de completat]." removed.
  - b4 „Da. Multe piese sunt unicate sau în serii foarte mici, iar stocul afișat este cel real." became „Da. Stocul afișat vine direct din inventarul magazinului."
  - b6 „Începem cu România. Livrarea în Belgia, Olanda și Franța: [de completat]." was reworded to the checkout wording.
  - b7 „Termen de livrare: [de completat]. Cost: [de completat]. Costul exact apare la finalizarea comenzii, înainte de plată." was reworded.
  - b8 „Curier: [de completat]." removed.
  - b9 „Verifică coletul la primire, în prezența curierului, și scrie-ne în aceeași zi, cu fotografii…" was reworded.
  - b11 „Card bancar: [de completat: rețelele acceptate]. Ramburs (plata la livrare): [de completat: disponibil sau nu]. Alte metode: [de completat]." was reworded.
  - b14 „[de completat: condiții, costuri, limite]." emptied.
  - b15 „Da. Factura se trimite pe email. [de completat]" emptied.
  - b18 „[de completat], conform Termenilor și condițiilor." emptied.
  - b19 „[de completat: verificat de jurist]" removed.
  - b20 „Produsele confecționate după specificațiile tale sau personalizate în mod clar pot fi exceptate de la dreptul de retragere, conform legii. Îți spunem acest lucru înainte de confirmarea comenzii. [de completat: verificat de jurist]" emptied.
  - b21 „Condiții și termene: [de completat]." removed, and „număr de comandă" became „numărul comenzii".
  - b23 „Fiecare produs își declară materialul real în pagina sa." was softened.
  - b28 „Din Indonezia și Malaezia, de la un furnizor cu care lucrăm direct." emptied.
  - b29 „Unele piese sunt realizate de ateliere partenere." removed, and „; originea fiecărei piese este indicată în pagina produsului" became „, în pagina produsului".
  - b30 „Pentru pielea exotică, informațiile de origine legală (inclusiv documentele aplicabile) sunt indicate în pagina produsului. Documente disponibile la cerere: [de completat]." emptied.
  - b31 „Pagina fiecărui produs spune materialul real. Dacă piesa este din piele bovină presată, scrie asta." was softened.
  - b36 „Termen: [de completat]. Preț: stabilit de la caz la caz. Avans: [de completat]." emptied.
  - b37 „[de completat]" emptied.

### Shared-file requests
- `dp-chrome.css`: append `/tmp/pages-password.css` (password visual, scrim, loop-button position, 24 px footer links, forced colours, print).

### Locale changes (helper)
- Added `withdrawal.model_form_to`, `blog.copy_manual`, `blog.copy_field_label`.
- Changed `withdrawal.products_hint`.
- Deleted `contact.details.new_tab` (it now uses `general.new_window`).

### Renderer
- No repository changes. Comments were tested on a /tmp copy with comments enabled.

### Tests
- Ran `/tmp/pages-site` at 320/390/1440 px with JS off, reduced motion, forced colours, print emulation and keyboard only.
- Checked the withdrawal flow both ways, the draft restore, FAQ filter and plurals, guide tabs, comments, the copy fallback with clipboard denied, the model-form trader line, the password visual (injected), and policy overflow and print.
- `check_theme`: 0 errors in lane files. `node --check` passes. Console is clean.
- Not tested: real Shopify posts and errors, the theme editor (design-mode hints, block:select), and the gift card (not built by the preview).
