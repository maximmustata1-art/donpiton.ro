# Preview renderer

Renders the Shopify theme into the static, browsable preview published on the `gh-pages` branch. It is a Python Liquid interpreter with sample data (`preview_data.py`) and a browser shim (`preview-shim.js`) that fakes the cart, section rendering, predictive search and form posts. It approximates Shopify; it does not replace testing on a real preview theme.

## How to run

```bash
cd <repository root>
python3 -I tools/render/build.py --base /donpiton.ro/ --out /tmp/donpiton-site     # renders 32 pages + this report
node tools/render/shoot.mjs /tmp/donpiton-site /tmp/donpiton-shots /donpiton.ro/       # screenshots + checks.json
node tools/render/interact.mjs /tmp/donpiton-site /tmp/donpiton-shots /donpiton.ro/    # 20 behaviour checks
```
Publish: copy the contents of the output folder to the `gh-pages` branch root (it already contains `.nojekyll`, `404.html`, `robots.txt`).
Other options: `--origin URL` (default https://maximmustata1-art.github.io), `--theme DIR` (default: the repo root two levels up).
