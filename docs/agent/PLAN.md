# Plan

Updated 1 Dec 2026. Each lane owned a disjoint set of files; shared files (`dp-base.css`, `dp-global.js`, `layout/theme.liquid`, `config/*`, `locales/*`) were changed only by the orchestrator. Acceptance criteria for each finding are in the lane audit files ("Fix" lines). Each lane appended a "Build phase — what was done" section to its file.

| # | Lane | Owner | Status |
|---|---|---|---|
| A | Document head, SEO, home, settings, locales, shared JS/CSS | orchestrator | done: commits `head: …`, `home: …`, `global: …`, `base: …` |
| B | Header, menu, search, footer, cart | lane agent | done: commit `chrome + cart: …` |
| C | Collections, search page, 404, card, price | lane agent | done: commit `catalogue: …` |
| C2 | Runway and Vault | lane agent | in progress |
| D | Product page | lane agent | done: commit `product: …` |
| F | Content and system pages | lane agent | done: commit `pages: …` |
| H | Media | orchestrator | plan written (`MEDIA-PLAN.md`); uploads blocked until the store is reachable; no credits spent |
| E | Design elevation (founder direction, 1 Dec) | orchestrator | two looks published on the preview for the founder to choose; theme unchanged until the founder chooses |
| V | Verification | orchestrator + independent reviewer | after C2 |

## Order from here

1. Review and commit the Runway and Vault lane.
2. Verification (brief section 12): static checks; rendered checks in RO and EN; screenshots at 360–1920 px; journeys from Appendix A; accessibility scan; independent reviewer on the full diff `main…dp/complete-store`.
3. Fix valid review findings.
4. Pull request into `main` with the change log, evidence, founder inputs, assumptions and proposals. Do not merge: Shopify cannot be checked for which theme is connected or published (brief 5.2 condition).
5. When the founder picks a look: build it into the theme (fonts self-hosted, tokens in `dp-base.css`, design lock updated), re-verify and refresh the preview.
6. When the store is reachable: create the preview theme, missing collections, pages, menus and metafield definitions; upload the films and stills to Shopify Files; re-run the rendered checks on Shopify.
