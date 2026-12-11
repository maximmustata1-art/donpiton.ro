# Threat model: donpiton.ro Shopify theme

Last reviewed: 2026-12-11 · Scope: this repository (branch `main` and the agent tooling added on `ccr-48515987-6fe3y7`) · Review again when anything under [When to revisit](#when-to-revisit) changes.

This repository is a custom Shopify Online Store 2.0 theme for **donpiton.ro**, a Romanian (EU) shop selling clothing, bags and accessories, some made of exotic leather. Shopify hosts everything that matters most: checkout, payments, customer accounts, orders and the admin. The theme decides what HTML and JavaScript run on the storefront origin, so its main risks are script injection on the storefront, third-party code and data flows, and who can change the theme through GitHub.

## 1. System overview

```
 Shopper's browser ──HTTPS──▶ donpiton.ro storefront (Shopify)
   │  runs theme JS on the storefront origin        │ renders Liquid from this theme
   │  same-origin fetches: /cart*.js, /search/       │ forms post to Shopify: contact, customer
   │  suggest.json, Section Rendering API            │ (newsletter), cart, localization, password
   ├──▶ cdn.jsdelivr.net (Lenis smooth-scroll script, home page, desktop)
   ├──▶ d8j0ntlcm91z4.cloudfront.net (hero and collection videos, a third-party account)
   ├──▶ cdn.shopify.com (assets, gift-card QR script)
   └──▶ optional: withdrawal "ack_endpoint" (merchant-chosen form service, currently empty)

 Checkout, payment, customer accounts, admin ── Shopify-hosted, outside this theme

 GitHub repo (public) ──branch main──▶ Shopify GitHub integration ──▶ store theme
   ├── branch gh-pages ──▶ GitHub Pages design preview (sample data)
   └── developers and AI coding agents push branches; agent tooling lives in .claude/
```

## 2. What we protect

| Asset | Why it matters |
|---|---|
| Integrity of the live storefront (HTML and JS served on donpiton.ro) | Script on this origin can rewrite prices and links, read the cart, see what shoppers type into forms (contact, newsletter, withdrawal) and make cart requests as the shopper. |
| Shopper personal data seen by the theme | Names, emails, phone numbers, order numbers and withdrawal reasons in forms; cart contents. GDPR applies. |
| The merchant's Shopify admin and staff accounts | Full control of the store, orders and customer data. Not in this repo, but theme work touches it via the GitHub integration. |
| Write access to `main` | `main` *is* the theme connected to Shopify. |
| Developer and agent environments | They hold GitHub push rights and API keys (for example the 21st.dev key saved on the cloud environment). |
| Brand and legal compliance | EU Omnibus price display, the 14-day withdrawal flow, the ANPC complaints link and GPSR data are rendered by the theme. |

## 3. Who might attack, and how

| Actor | Capability |
|---|---|
| Anonymous shopper or attacker on the web | Sends any query string, form input, cart line-item property or cart note; crafts links to the store (including legacy cart permalinks); can make a victim's browser visit them. |
| Compromised third party | jsDelivr/npm package, the video CDN account, a Shopify app injecting script through `content_for_header`, a form service behind `ack_endpoint`. |
| Supply-chain attacker on developer tooling | Pushes to a GitHub repo whose skills or plugins are installed into agent sessions, or plants files in a template that an agent is asked to restyle. |
| Prompt injection | Text in web pages, templates or tool output that an AI agent reads while it has push rights and auto-approved tools. |
| Someone with repo write access | Changes `main`, which reaches the live store with no review today. |
| Merchant and staff | Trusted. Section settings, product descriptions, metafields and locale strings are merchant-controlled and treated as trusted HTML. |

## 4. Trust boundaries and data flows

| # | Flow | Untrusted input | Controls in place |
|---|---|---|---|
| B1 | Shopper → Liquid rendering | `search.terms`, `form.*`, cart line-item properties, `cart.note`, collection title on `/collections/vendors?q=` and `/collections/types?q=` | Search terms escaped or URL-encoded; contact name/email/phone escaped; meta tags `strip_html \| escape`; JSON via `\| json`. **Gaps:** cart properties, cart note, footer/password `form.email`, contact `form.body` and `collection.title` are output raw (see TM-01, TM-02). |
| B2 | Shopify JSON / section HTML → theme JS | `/search/suggest.json`, `/cart.js`, Section Rendering API responses | Predictive search builds `innerHTML` only through `esc()` (`assets/dp-chrome.js`); toasts and errors use `textContent`; section re-renders insert server-rendered HTML, so they are as safe as the Liquid in B1. No `eval`, `new Function`, string timers, `document.write` or `postMessage` listeners. |
| B3 | URL, `location.hash`, storage → theme JS | `?scene=`, `?variant=`, `#hash`, `sessionStorage` | Used only for lookups, `getElementById` and `history.replaceState`; never inserted as markup. |
| B4 | Storefront → third-party hosts | Code and media from jsDelivr and CloudFront | jsDelivr version is pinned exactly (`lenis@1.3.23`), but there is no Subresource Integrity hash. CloudFront serves media only (no script). |
| B5 | Storefront → optional form service | Withdrawal form PII (name, email, order number, products, reason) | Off by default (`ack_endpoint` empty in `templates/page.withdrawal.json`). Its setting text says to name the service in the privacy policy. |
| B6 | GitHub → Shopify | Anything merged into `main` | None in the repo: the repo is public, `main` has no branch protection, there is no CI. Shopify syncs `main` to the connected theme, and edits made in the theme editor are committed back to the branch. |
| B7 | Third-party repos → agent sessions | Skills, plugins and hooks installed into Claude Code | Committed skills pinned in `skills-lock.json` (taste-skill at commit `952435f`). The cloud environment's setup script installs other skills from GitHub HEAD on every session, unpinned. |
| B8 | Untrusted web content → agent tools | Pages and templates an agent opens, builds or restyles | The `design-taste-frontend` Stop hook runs browser checks automatically; `playwright-cli`'s `allowed-tools` pre-approves `playwright-cli` and `npx playwright` commands while that skill is active. |

## 5. Threats

Ratings are likelihood × impact for this shop today. Status: **open** (action recommended), **accepted**, or **verify** (needs a test on a development store).

### Storefront

| ID | Threat | Where | Rating | Status and mitigation |
|---|---|---|---|---|
| TM-01 | Stored or one-click XSS through cart line-item properties or the cart note. Normally self-XSS; legacy cart permalinks (`/cart/<variant>:1?properties=<base64 JSON>&note=…&storefront=true`) could plant the value in a victim's cart. The `<a href="{{ property.last }}">` branch also accepts a `javascript:` URL that contains `/uploads/`. | `sections/dp-cart-drawer.liquid:101`, `sections/dp-main-cart.liquid:95`, `sections/dp-main-cart.liquid:153` | Medium if Shopify does not escape these values, low otherwise | **Verify, and harden regardless.** Shopify documents the permalink delivery path (`properties`, `note`, `storefront=true`) and publishes this same unescaped markup in its own cart example and Dawn, which suggests it escapes these values on input; no documentation confirms that. The `javascript:` link needs the victim to click it, and the theme has no account pages on this origin. Test on a development store: open `/cart/<variantId>:1?properties=<base64url of {"Design":"javascript:alert(document.domain)//uploads/proof.png","Txt":"<img src=x onerror=alert(1)>"}>&note=%3Cimg%20src%3Dx%20onerror%3Dalert(2)%3E&storefront=true`, view the source of `/cart`, then click "proof.png". Fix either way: `\| escape` on `property.first`, `property.last` and `cart.note`, and link a property only when it starts with `https://`. |
| TM-02 | Reflected markup through other raw echoes | `form.email` in `sections/dp-footer.liquid:56` and `sections/dp-password.liquid:89`; `form.body` in `sections/dp-page-contact.liquid:92`; `collection.title` in `sections/dp-main-collection.liquid:19` and `sections/dp-main-product.liquid:46` | Low | **Open (hardening).** Add `\| escape` to each; the same files already escape neighbouring fields. |
| TM-03 | A compromised CDN or package serves malicious script on the storefront origin | Lenis from `cdn.jsdelivr.net` (`sections/dp-home-hero.liquid:39`, `assets/dp-home.js:21`) | Low likelihood, high impact | **Open.** Self-host `lenis.min.js` in `assets/`, or add `integrity` and `crossorigin="anonymous"` to the injected `<script>`. |
| TM-04 | Third-party video host swaps content or tracks visitors | `d8j0ntlcm91z4.cloudfront.net/user_…` in `templates/index.json` | Low | **Open.** Move the videos to Shopify Files (`cdn.shopify.com`), which also avoids sending visitors' IP addresses to another processor. |
| TM-05 | Withdrawal form PII sent to a third-party form service | `ack_endpoint` setting, `assets/dp-pages.js` (around lines 198–203 and 264–276) | Low (off today) | **Accepted while empty.** If enabled: use an EU-hosted service with a data processing agreement, name it in the privacy policy, use HTTPS only. |
| TM-06 | PII kept in browser storage | `sessionStorage['dp-withdrawal-ack']` (`assets/dp-pages.js:260`) | Low | **Accepted.** Same-origin, cleared when the tab closes, rendered back with `textContent`. Any XSS (TM-01, TM-03) could read it. |
| TM-07 | App scripts injected through `content_for_header` | `layout/theme.liquid:93` | Depends on installed apps | **Open (process).** Install only apps you need, review their permissions, remove unused ones. |
| TM-08 | Staff account takeover | Shopify admin | Medium | **Open (process).** Require two-step authentication for every staff account and collaborator; give staff the fewest permissions they need. |

### Repository and delivery

| ID | Threat | Where | Rating | Status and mitigation |
|---|---|---|---|---|
| TM-09 | An unreviewed change on `main` reaches the live theme: a mistaken push, a compromised GitHub account or token, or an AI agent with push rights | `main`, Shopify GitHub integration | Medium likelihood, high impact | **Open.** Protect `main`: require pull requests and at least one review, block force-pushes and deletion. Require two-factor authentication on GitHub. Let agents push only to non-`main` branches (as now). Keep the connected Shopify theme unpublished until a change has been previewed. |
| TM-10 | Agent tooling committed to the theme repo runs code in developer environments. The `design-taste-frontend` skill declares a Stop hook that runs `scripts/gate.mjs` and starts headless Chrome against local HTTP servers | `.claude/skills/design-taste-frontend/` | See status | **Open — confirmed vulnerability (medium–high).** The checker's local file server is not confined to the project. Its root comes from `.taste-skill/build.json` (`root`, accepted even if absolute or outside the project: `scripts/gate.mjs:730`) or climbs one folder per `../` in the page (`scripts/consistency.mjs:4577-4578`, `assets/layout/check.mjs`). The server streams any file under that root (`scripts/consistency.mjs:4583-4587`) to a page whose JavaScript runs with open network access. The Stop hook treats any folder one or two levels below the session folder that contains `.taste-skill/build.json` as an active build (`scripts/gate.mjs:181-196`), so a cloned template that ships such a file can read and send out files such as `~/.ssh/*` or cloud credentials when the agent next stops. Precondition: the skill has been invoked in that session. Mitigation: use the skill only on your own code, never on downloaded templates; delete any `.taste-skill/` folder you did not create; report upstream (fix: clamp the root to the project, ignore markers the session did not write, block non-local requests in the checker's Chrome). Same risk applies to the global copy installed by the cloud setup script. |
| TM-11 | Unpinned third-party skills and plugins installed into every cloud session | Cloud environment setup script: `emilkowalski/skills`, `nutlope/hallmark`, `lucasmarkes/hairline`, `heydamir/unslop` and `Leonxlnx/taste-skill` (from GitHub HEAD), plus `@playwright/cli@0.1.25` and `@astryxdesign/cli@0.7.22` (pinned) | Low likelihood, high impact | **Open.** Each new session gets whatever those repos hold at that moment, with the session's push rights and saved API keys. Pin each source to a reviewed commit, and remove skills you do not use. |
| TM-12 | Prompt injection through browsed pages leads to auto-approved actions | `.claude/skills/playwright-cli/SKILL.md` `allowed-tools` pre-approves `playwright-cli` and `npx playwright` commands, which include running page code | Low | **Accepted with care.** Drop the `allowed-tools` line if you want every browser command confirmed. |
| TM-13 | API keys available to every cloud session | 21st.dev key saved as a network secret on the Default environment (sent only to `21st.dev` by the proxy, never visible inside sessions) | Low | **Accepted.** Rotate it if a session is suspected compromised; remove it if the 21st CLI is not used. |
| TM-14 | Public repo exposes theme code and settings | Whole repo, `config/settings_data.json` | Low | **Accepted.** No secrets are stored in the repo today. Never commit Admin API tokens, app secrets or customer exports; turn on GitHub secret scanning and push protection. |
| TM-15 | The public GitHub Pages preview leaks real data or is mistaken for the store | `gh-pages` branch, `maximmustata1-art.github.io/donpiton.ro/` | Low | **Accepted.** It uses sample data only. Keep it that way and keep checkout links off it. |

## 6. Out of scope

Shopify-hosted surfaces: checkout, payments, customer accounts and login, order processing, the admin, platform-level headers and bot protection. Shopify is responsible for these under its own security programme. The other branches in the repo (`dp/complete-store`, `t`, `theme-zip`) were not reviewed.

## 7. Recommended actions, in order

1. **Protect `main`** (TM-09): require reviewed pull requests, block force-pushes, and require 2FA for GitHub and Shopify staff (TM-08).
2. **Stop the taste-skill file-read risk** (TM-10): do not run `design-taste-frontend` on third-party templates, and either remove it from this repo and the setup script or wait for an upstream fix. It is 40 MB the theme does not need.
3. **Escape the raw cart and form echoes** (TM-01, TM-02), then run the TM-01 test on a development store.
4. **Self-host Lenis and the hero videos** (TM-03, TM-04).
5. **Pin the setup-script skill sources** to reviewed commits and remove unused ones (TM-11).

## When to revisit

- A new third-party script, pixel or app is added.
- A new form, or a new place that shows shopper-entered data (reviews, wishlists, customer account pages).
- `ack_endpoint` is set.
- The GitHub integration, branch setup or deploy process changes.
- New agent skills, plugins or hooks are committed to this repo or added to the setup script.
