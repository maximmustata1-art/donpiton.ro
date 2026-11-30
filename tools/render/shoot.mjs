// Screenshot + automated checks for the static preview.
// usage: node shoot.mjs <siteDir> <shotsDir> [base=/donpiton.ro/] [pagesFilter]
// Serves <siteDir> under <base> with python3 -m http.server (via a temp parent folder),
// stubs the remote media CDN (unreachable from the build box) with local stand-ins,
// captures 1440x900 and 390x844 (viewport + full page) and writes checks.json.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw;
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, symlinkSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';

const [, , siteDir, shotsDir, baseArg = '/donpiton.ro/', filter = ''] = process.argv;
const base = baseArg.endsWith('/') ? baseArg : baseArg + '/';
const serveRoot = join(tmpdir(), 'dp-preview-serve');
rmSync(serveRoot, { recursive: true, force: true });
mkdirSync(join(serveRoot, ...base.split('/').filter(Boolean).slice(0, -1)), { recursive: true });
symlinkSync(siteDir, join(serveRoot, ...base.split('/').filter(Boolean)));
const port = 8700 + Math.floor(Math.random() * 200);
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: serveRoot, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(800);
mkdirSync(shotsDir, { recursive: true });

// pages = every index.html + 404.html
const pages = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (!['assets', 'preview'].includes(n)) walk(p); }
    else if (n === 'index.html' || n === '404.html') {
      const r = relative(siteDir, p).replace(/index\.html$/, '');
      pages.push(r);
    }
  }
})(siteDir);
pages.sort();
const extra = ['search/?q=geanta', 'collections/vault/?filter.v.option.culoare=Mov&sort_by=price-ascending'];
const list = pages.concat(extra).filter((p) => !filter || p.includes(filter));

const standIn = (label, w = 1200, h = 1500) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2826"/><stop offset="1" stop-color="#151413"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w / 2}" cy="${h * 0.46}" r="${w * 0.22}" fill="#3a3734"/>
<text x="50%" y="${h * 0.86}" fill="#8d8780" font-family="Arial" font-size="${Math.round(w / 26)}" text-anchor="middle">${label}</text></svg>`;

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];
const VIEWS = [
  { name: 'desktop', width: 1440, height: 900, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
];
for (const view of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, isMobile: view.mobile, hasTouch: view.mobile, deviceScaleFactor: 1, locale: 'ro-RO' });
  await ctx.route(/cloudfront\.net/, (route) => {
    const url = route.request().url();
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return route.abort();
    const id = url.split('/').pop().split('?')[0].slice(0, 8);
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: standIn('stand-in ' + id) });
  });
  await ctx.route(/cdn\.jsdelivr\.net|cdn\.shopify\.com|fonts\.(googleapis|gstatic)/, (r) => r.abort());
  for (const p of list) {
    const page = await ctx.newPage();
    const issues = { console: [], pageerrors: [], failed: [], http: [] };
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) issues.console.push(`${m.type()}: ${m.text()}`.slice(0, 300)); });
    page.on('pageerror', (e) => issues.pageerrors.push(String(e.message).slice(0, 300)));
    page.on('requestfailed', (r) => { const u = r.url(); if (!/cloudfront|jsdelivr|cdn\.shopify|googleapis|gstatic/.test(u)) issues.failed.push(`${u} ${r.failure() && r.failure().errorText}`); });
    page.on('response', (r) => { const u = r.url(); if (u.includes('127.0.0.1') && r.status() >= 400) issues.http.push(`${r.status()} ${u}`); });
    const url = `http://127.0.0.1:${port}${base}${p}`;
    try { await page.goto(url, { waitUntil: 'load', timeout: 30000 }); } catch (e) { issues.pageerrors.push('goto: ' + e.message); }
    await sleep(p === '' ? 5200 : 2600);
    // walk the page once so scroll reveals / lazy media / IntersectionObservers fire, then back to the top
    await page.evaluate(async () => {
      const H = document.documentElement.scrollHeight;
      for (let y = 0; y < H; y += Math.round(innerHeight * 0.6)) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 140)); }
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo({ top: 0, behavior: 'instant' });
    }).catch(() => {});
    await sleep(1200);
    const slug = (p.replace(/[/?=&.]+/g, '_').replace(/_+$/, '') || 'index');
    const checks = await page.evaluate(() => {
      const W = innerWidth;
      const out = { overflow: [], brokenImages: [], emptySections: [], tinyText: 0, liquidErrors: [], missingTr: [] };
      const sw = document.documentElement.scrollWidth;
      if (sw > W + 1) out.overflowWidth = sw;
      // elements poking out of the viewport that no inner overflow container clips (body/html clipping hides them)
      const clippedByAncestor = (el) => {
        for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (/(hidden|clip|auto|scroll)/.test(cs.overflowX) && a.getBoundingClientRect().right <= W + 1) return true;
          if (cs.position === 'fixed' || a.hidden || cs.display === 'none' || cs.visibility === 'hidden') return true;
          if (a.tagName === 'DETAILS' && !a.open) return true;
          if (cs.transform !== 'none' && a.getBoundingClientRect().left >= W) return true;
        }
        return false;
      };
      const seen = new Set();
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.right <= W + 1) return;
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed' || cs.visibility === 'hidden' || el.closest('[hidden],dialog:not([open]),.dp-sr,.dpv-sr')) return;
        if (r.left >= W - 1) return; // fully off-canvas (drawers, carousels)
        if (clippedByAncestor(el)) return;
        const sel = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        if (!seen.has(sel) && seen.size < 6) { seen.add(sel); out.overflow.push(`${sel} ${Math.round(r.left)}-${Math.round(r.right)}`); }
      });
      document.querySelectorAll('img[src]').forEach((img) => { if (img.complete && img.naturalWidth === 0) out.brokenImages.push((img.currentSrc || img.src).slice(0, 120)); });
      document.querySelectorAll('.shopify-section').forEach((s) => {
        const r = s.getBoundingClientRect();
        const hasMedia = s.querySelector('img,video,svg,iframe,canvas');
        const text = (s.innerText || '').trim();
        const fixedInside = Array.from(s.querySelectorAll('*')).some((el) => getComputedStyle(el).position === 'fixed');
        const lazy = s.querySelector('dp-related');
        if (getComputedStyle(s).display !== 'none' && r.height < 8 && !fixedInside && !lazy && !s.querySelector('dp-cart-drawer')) out.emptySections.push(`${s.id} h=${Math.round(r.height)}`);
        else if (!text && !hasMedia && !s.querySelector('dp-cart-drawer')) out.emptySections.push(`${s.id} (no text/media)`);
      });
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const t = n.textContent.trim();
        if (!t) continue;
        const el = n.parentElement;
        if (!el || el.closest('.dp-sr,.dpv-sr,[hidden],script,style,template,noscript')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        if (parseFloat(cs.fontSize) < 9.5 && el.getBoundingClientRect().width > 0 && !el.closest('.dp-pv')) out.tinyText++;
        if (/Liquid (syntax )?error/i.test(t)) out.liquidErrors.push(t.slice(0, 120));
        if (/Translation missing/i.test(t)) out.missingTr.push(t.slice(0, 120));
      }
      out.title = document.title;
      out.height = document.documentElement.scrollHeight;
      return out;
    }).catch((e) => ({ error: e.message }));
    await page.screenshot({ path: join(shotsDir, `${slug}--${view.name}.png`) });
    await page.screenshot({ path: join(shotsDir, `${slug}--${view.name}-full.png`), fullPage: true }).catch(() => {});
    results.push({ page: p, view: view.name, ...issues, ...checks });
    console.log(view.name, p, issues.pageerrors.length + issues.console.length ? `console:${issues.console.length} exc:${issues.pageerrors.length}` : 'ok', checks.overflow && checks.overflow.length ? 'OVERFLOW' : '');
    await page.close();
  }
  await ctx.close();
}
writeFileSync(join(shotsDir, 'checks.json'), JSON.stringify(results, null, 1));
await browser.close();
server.kill();
rmSync(serveRoot, { recursive: true, force: true });
