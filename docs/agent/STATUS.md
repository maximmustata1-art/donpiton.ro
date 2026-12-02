# Status — don piton store completion

Working branch: `dp/complete-store` (from `main` at `2d35142`). Updated: 1 Dec 2026, night.

## Where things stand (1 Dec 2026, night)

- Phases 0–5 done. Phase 6: pull request into `main` opened, **not merged** (the published/connected theme cannot be checked while the store is locked).
- Every lane is committed: A head/home/settings, B chrome/cart, C1 catalogue, C2 Runway/Vault, D product, F pages.
- Independent review: 0 P0, 0 P1, 6 P2, 18 P3. All 24 findings fixed (see "Review outcome").
- Preview republished with all work and the two design looks ("Aspect" tab).
- Waiting on the founder: the look; languages at launch; made-to-measure; cash on delivery; hero tagline capitals.
- Founder direction (1 Dec): Europe and worldwide; quality first, value second; "the new Hermès" with Bottega-level recognition. Applied to new copy; the look itself waits for the founder's choice.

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

1. Founder: the blockers in `FOUNDER-INPUTS.md`, starting with reactivating the store.
2. When the store is reachable: preview theme, metafield definitions, collections, pages, menus, film re-hosting; then a test on Shopify itself and the merge checks.
3. Build the chosen look into the theme when the founder answers.
