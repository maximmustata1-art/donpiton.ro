"""Static QA for the rendered preview site.

usage: python3 -I qa_site.py <site_dir> <base_path e.g. /donpiton.ro/> <out_dir> [--shots] [--port=8765]

Serves <site_dir> under <base_path> on localhost, visits every index.html at a
desktop and a mobile viewport, and reports per page:
  - JS exceptions / console errors
  - local requests that failed (404 etc.)  -- external hosts are ignored (no network here)
  - internal links pointing at files that do not exist
  - horizontal overflow (scrollWidth > viewport width)
  - template leftovers: '{{', '{%', 'Liquid error', 'translation missing', '[de completat'
  - document structure: duplicate ids, number of <h1>, images without alt, form controls without a
    label, links and buttons without an accessible name
Writes <out_dir>/qa-report.md (+ PNGs with --shots).
"""
import http.server
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse, unquote

from playwright.sync_api import sync_playwright

site = Path(sys.argv[1]).resolve()
base = sys.argv[2]
if not base.endswith("/"):
    base += "/"
out = Path(sys.argv[3]).resolve()
shots = "--shots" in sys.argv
out.mkdir(parents=True, exist_ok=True)

PORT = next((int(a.split('=')[1]) for a in sys.argv if a.startswith('--port=')), 8765)


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = unquote(urlparse(path).path)
        if not p.startswith(base):
            return str(site / "__nope__")
        rel = p[len(base):]
        full = site / rel
        if full.is_dir():
            full = full / "index.html"
        return str(full)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{PORT}"

pages = sorted(
    "/" + str(p.parent.relative_to(site)).replace(".", "").strip("/")
    for p in site.rglob("index.html")
)
pages = [base + p.strip("/") + ("/" if p.strip("/") else "") for p in pages]

LEFTOVER = re.compile(r"\{\{|\{%|Liquid error|translation missing|\[de completat|\[to be completed", re.I)
VIEWPORTS = {"desktop": (1440, 900, False), "mobile": (390, 844, True)}

rows = []
issues_total = 0
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    for vp, (w, h, mobile) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile,
                                  device_scale_factor=1, reduced_motion="no-preference")
        # block external hosts quickly (no network in this sandbox)
        ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
        for url in pages:
            page = ctx.new_page()
            errs, failed = [], []
            page.on("pageerror", lambda e: errs.append("EXC " + str(e)[:300]))
            page.on("console", lambda m: errs.append(f"{m.type} {m.text[:300]}") if m.type == "error" and "net::ERR_FAILED" not in m.text and "Failed to load resource" not in m.text else None)
            page.on("requestfailed", lambda r: failed.append(r.url) if r.url.startswith(origin) else None)
            page.on("response", lambda r: failed.append(f"{r.status} {r.url}") if r.url.startswith(origin) and r.status >= 400 else None)
            try:
                page.goto(origin + url, wait_until="load", timeout=20000)
            except Exception as e:  # noqa: BLE001
                errs.append("GOTO " + str(e)[:200])
            page.wait_for_timeout(1500)
            info = page.evaluate("""() => {
              const vw = document.documentElement.clientWidth;
              const over = [];
              if (document.documentElement.scrollWidth > vw + 1) {
                for (const el of document.querySelectorAll('body *')) {
                  const r = el.getBoundingClientRect();
                  if (r.right > vw + 2 && r.width > 0 && getComputedStyle(el).position !== 'fixed') {
                    over.push((el.className && el.className.baseVal === undefined ? el.tagName.toLowerCase() + '.' + String(el.className).trim().split(/\\s+/).join('.') : el.tagName.toLowerCase()) + ' r=' + Math.round(r.right));
                    if (over.length > 6) break;
                  }
                }
              }
              const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
              const ids = {}; document.querySelectorAll('[id]').forEach(e => { ids[e.id] = (ids[e.id] || 0) + 1; });
              const dupIds = Object.keys(ids).filter(k => ids[k] > 1);
              const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
              const named = (el) => !!((el.getAttribute('aria-label') || '').trim() || el.getAttribute('aria-labelledby') || (el.getAttribute('title') || '').trim() || (el.textContent || '').trim() || el.querySelector('img[alt]:not([alt=""]), svg title'));
              const noAlt = [...document.querySelectorAll('img:not([alt])')].map(desc);
              const unlabelled = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')].filter(el => {
                if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')) return false;
                if (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) return false;
                return !el.closest('label');
              }).map(desc);
              const unnamed = [...document.querySelectorAll('a[href], button, [role=button]')].filter(el => !named(el)).map(desc);
              return { sw: document.documentElement.scrollWidth, vw, over, links, dupIds, noAlt, unlabelled, unnamed,
                       h1: document.querySelectorAll('h1').length,
                       text: document.body ? document.body.innerText : '', title: document.title };
            }""")
            leftovers = sorted(set(m.group(0) for m in LEFTOVER.finditer(info["text"])))
            broken = []
            for href in set(info["links"]):
                if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")) or re.match(r"^https?://", href):
                    continue
                p = urlparse(href).path
                if not p.startswith(base):
                    broken.append(href + " (outside base)")
                    continue
                f = site / unquote(p[len(base):])
                if not (f.is_file() or (f / "index.html").is_file()):
                    broken.append(href)
            prob = []
            if errs:
                prob.append("JS: " + " | ".join(errs[:4]))
            if failed:
                prob.append("404/failed: " + ", ".join(sorted(set(failed))[:6]))
            if broken:
                prob.append(f"broken links ({len(broken)}): " + ", ".join(sorted(broken)[:8]))
            if info["sw"] > info["vw"] + 1:
                prob.append(f"h-overflow {info['sw']}>{info['vw']}: " + "; ".join(info["over"]))
            if leftovers:
                prob.append("leftovers: " + ", ".join(leftovers))
            if info["dupIds"]:
                prob.append("duplicate ids: " + ", ".join(info["dupIds"][:8]))
            if info["h1"] != 1:
                prob.append("h1 count = %d" % info["h1"])
            if info["noAlt"]:
                prob.append("img without alt: " + ", ".join(info["noAlt"][:6]))
            if info["unlabelled"]:
                prob.append("form controls without a label: " + ", ".join(info["unlabelled"][:6]))
            if info["unnamed"]:
                prob.append("links/buttons without a name: " + ", ".join(info["unnamed"][:6]))
            issues_total += len(prob)
            rows.append((vp, url, info["title"], prob))
            if shots:
                name = (url[len(base):].strip("/").replace("/", "_") or "home") + f"_{vp}.png"
                page.screenshot(path=str(out / name), full_page=False)
            page.close()
        ctx.close()
    browser.close()
srv.shutdown()

lines = [f"# QA report — {len(pages)} pages × {len(VIEWPORTS)} viewports — {issues_total} issue lines\n"]
for vp, url, title, prob in rows:
    mark = "OK" if not prob else "ISSUES"
    lines.append(f"- **{vp}** `{url}` — {title} — {mark}")
    for p in prob:
        lines.append(f"    - {p}")
(out / "qa-report.md").write_text("\n".join(lines) + "\n")
print("\n".join(lines[:200]))
