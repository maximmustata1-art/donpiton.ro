// Interaction test of the preview shim + theme JS. usage: node interact.mjs <siteDir> <shotsDir> [base]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const [, , siteDir, shotsDir, baseArg = '/donpiton.ro/'] = process.argv;
const base = baseArg.endsWith('/') ? baseArg : baseArg + '/';
const root = join(tmpdir(), 'dp-preview-interact');
rmSync(root, { recursive: true, force: true });
mkdirSync(root, { recursive: true });
symlinkSync(siteDir, join(root, base.replace(/\//g, '')));
const port = 8900 + Math.floor(Math.random() * 90);
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const U = (p) => `http://127.0.0.1:${port}${base}${p}`;
const browser = await pw.chromium.launch();
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(ok ? 'PASS' : 'FAIL', name, info); };
const errors = [];
async function ctxFor(mobile) {
  const c = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  await c.route(/cloudfront\.net/, (r) => (/\.mp4/.test(r.request().url()) ? r.abort() : r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><rect width="100%" height="100%" fill="#2a2826"/></svg>' })));
  await c.route(/jsdelivr|cdn\.shopify/, (r) => r.abort());
  return c;
}
const ctx = await ctxFor(false);
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INVALID_URL/.test(m.text())) errors.push(m.text()); });
const toastText = async () => (await page.locator('#dp-toast').textContent().catch(() => '')) || '';

// 1. PDP add to cart -> drawer
await page.goto(U('products/port-card-lzrd/'));
await page.waitForTimeout(1200);
await page.locator('label.dp-pillopt', { hasText: 'Mov' }).first().click();
await page.locator('[data-dp-atc]').click();
await page.waitForTimeout(1500);
const drawerOpen = await page.locator('dp-cart-drawer.is-open').count();
const drawerText = (await page.locator('dp-cart-drawer [data-dp-cart-content]').innerText()).replace(/\s+/g, ' ');
check('PDP add to cart opens drawer with the line', drawerOpen === 1 && /Port-card LZRD/.test(drawerText) && /Mov/.test(drawerText) && /790 lei/.test(drawerText), drawerText.slice(0, 160));
check('header count updated', (await page.locator('[data-dp-cart-count]').first().textContent()).trim() === '1');
await page.screenshot({ path: join(shotsDir, 'interact-01-drawer.png') });
// 2. drawer qty plus
await page.locator('dp-cart-drawer [data-dp-qty="plus"]').first().click();
await page.waitForTimeout(1500);
const drawer2 = (await page.locator('dp-cart-drawer [data-dp-cart-content]').innerText()).replace(/\s+/g, ' ');
check('drawer quantity + updates totals', /1\.580 lei/.test(drawer2) && /790 lei \/ buc/.test(drawer2), drawer2.slice(0, 200));
await page.screenshot({ path: join(shotsDir, 'interact-02-drawer-qty2.png') });
await page.keyboard.press('Escape');
// 3. add a default-variant product
await page.goto(U('products/portofel-bifold/'));
await page.waitForTimeout(1000);
await page.locator('[data-dp-atc]').click();
await page.waitForTimeout(1500);
const drawer3 = (await page.locator('dp-cart-drawer [data-dp-cart-content]').innerText()).replace(/\s+/g, ' ');
check('default-variant product: no option line, subtotal 2.870', /Portofel bifold/.test(drawer3) && !/Default Title/.test(drawer3) && /2\.870/.test(drawer3), drawer3.slice(0, 220));
// 4. cart page
await page.goto(U('cart/'));
await page.waitForTimeout(1500);
const cartTxt = (await page.locator('dp-cart-page').innerText()).replace(/\s+/g, ' ');
check('cart page renders stored lines', /Port-card LZRD/.test(cartTxt) && /Portofel bifold/.test(cartTxt) && /articole: 3/i.test(cartTxt), cartTxt.slice(0, 200));
await page.screenshot({ path: join(shotsDir, 'interact-03-cart.png'), fullPage: true });
await page.locator('dp-cart-page [data-dp-remove]').first().click();
await page.waitForTimeout(1500);
const cartTxt2 = (await page.locator('dp-cart-page').innerText()).replace(/\s+/g, ' ');
check('remove line on cart page', !/Port-card LZRD/.test(cartTxt2) && /Portofel bifold/.test(cartTxt2), cartTxt2.slice(0, 160));
await page.locator('button[name="checkout"], [name="checkout"]').first().click().catch(() => {});
await page.waitForTimeout(600);
check('checkout is stopped with the preview toast', /Previzualizare/.test(await toastText()), await toastText());
// 5. predictive search
await page.goto(U(''));
await page.waitForTimeout(1500);
await page.locator('[data-dp-search-open]').first().click();
await page.waitForTimeout(500);
await page.locator('[data-dp-search] input[type="search"], [data-dp-search] input[name="q"]').first().fill('geanta');
await page.waitForTimeout(1200);
const sug = (await page.locator('[data-dp-search-results]').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('predictive search (accent-insensitive)', /Geantă bowling/.test(sug) && /Geantă tote/.test(sug), sug.slice(0, 200));
await page.screenshot({ path: join(shotsDir, 'interact-04-predictive.png') });
await page.keyboard.press('Escape');
// 6. collection filter
await page.goto(U('collections/all/'));
await page.waitForTimeout(1200);
await page.locator('[data-dp-fsheet-open]').click();
await page.waitForTimeout(700);
await page.locator('[data-dp-fsheet] label.dp-check', { hasText: 'Mov' }).click();
await page.locator('[data-dp-fsheet] button[type="submit"]').click();
await page.waitForTimeout(1800);
const titles = await page.locator('[data-dp-grid] .dp-pcard__title').allInnerTexts();
check('filter Culoare=Mov narrows the grid', titles.length === 3 && titles.every((t) => /Port-card|tote|Curea/.test(t)), titles.join(' | '));
const chips = await page.locator('.dp-chips').innerText().catch(() => '');
check('active filter chip shown', /Mov/.test(chips), chips.replace(/\s+/g, ' '));
await page.screenshot({ path: join(shotsDir, 'interact-05-filter.png') });
await page.locator('[data-dp-sort]').selectOption('price-descending');
await page.waitForTimeout(1500);
const titles2 = await page.locator('[data-dp-grid] .dp-pcard__title').allInnerTexts();
check('sort price-descending', titles2[0] && /tote/.test(titles2[0]), titles2.join(' | '));
// 7. withdrawal 3 steps
await page.goto(U('pages/retragere/'));
await page.waitForTimeout(1200);
for (const f of await page.locator('[data-wd-step="1"] [data-wd-field]').all()) {
  const type = await f.getAttribute('type');
  const tag = await f.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { await f.selectOption({ index: 1 }).catch(() => {}); continue; }
  if (type === 'email') await f.fill('test@example.com');
  else if (type === 'date') await f.fill('2026-11-28');
  else if (type === 'checkbox') await f.check();
  else await f.fill('Test 123');
}
await page.locator('[data-wd-next]').click();
await page.waitForTimeout(800);
const step2 = await page.locator('[data-wd-step="2"]').isVisible();
check('withdrawal step 1 -> 2 (summary)', step2);
await page.screenshot({ path: join(shotsDir, 'interact-06-withdrawal-step2.png') });
await page.locator('[data-wd-step="2"] button[type="submit"]').click();
await page.waitForTimeout(1200);
const ack = await page.locator('[data-wd-step="3"]').isVisible().catch(() => false);
check('withdrawal step 2 -> 3 (acknowledgement) + toast', ack && /Previzualizare/.test(await toastText()), await toastText());
await page.screenshot({ path: join(shotsDir, 'interact-07-withdrawal-ack.png') });
// 8. newsletter
await page.goto(U('pages/despre/'));
await page.waitForTimeout(1000);
const nl = page.locator('.dp-footer form').first();
await nl.locator('input[type="email"]').fill('test@example.com');
await nl.locator('input[type="checkbox"]').check();
await nl.locator('button[type="submit"]').click();
await page.waitForTimeout(600);
check('footer newsletter stopped with toast', /Previzualizare/.test(await toastText()));
// 9. runway add-all on a look
await page.goto(U('collections/runway/'));
await page.waitForTimeout(2000);
await page.locator('[data-rw-panel="0"] [data-rw-all]').click().catch((e) => errors.push('runway click ' + e.message));
await page.waitForTimeout(1500);
const rwStatus = (await page.locator('.rw__panel').innerText()).replace(/\s+/g, ' ');
const count = (await page.locator('[data-dp-cart-count]').first().textContent()).trim();
check('runway "add full look" reacts (pickers or cart)', Number(count) > 1 || /Alege|alege/.test(rwStatus), 'cart count ' + count + ' / ' + rwStatus.slice(0, 120));
await page.screenshot({ path: join(shotsDir, 'interact-08-runway-add.png') });
// 10. banner dismiss persists
await page.locator('[data-dp-pv-close]').click();
await page.reload();
await page.waitForTimeout(800);
check('preview banner dismissal remembered', !(await page.locator('.dp-pv').isVisible()));
// 11. language switch -> toast
await page.evaluate(() => localStorage.removeItem('dp-preview-banner'));
await page.goto(U(''));
await page.waitForTimeout(1000);
await page.locator('.dp-header button[name="locale_code"][value="en"]').first().click().catch((e) => errors.push('locale ' + e.message));
await page.waitForTimeout(600);
check('language switch stopped with toast', /Previzualizare/.test(await toastText()));
// 12. mobile drawer + menu
const m = await ctxFor(true);
const mp = await m.newPage();
mp.on('pageerror', (e) => errors.push('mobile: ' + e.message));
await mp.goto(U('products/curea-de-ceas/'));
await mp.waitForTimeout(1200);
await mp.locator('[data-dp-atc]').click();
await mp.waitForTimeout(1500);
check('mobile add to cart opens drawer', (await mp.locator('dp-cart-drawer.is-open').count()) === 1);
await mp.screenshot({ path: join(shotsDir, 'interact-09-mobile-drawer.png') });
await mp.goto(U(''));
await mp.waitForTimeout(1500);
await mp.locator('[data-dp-menu-open]').first().click();
await mp.waitForTimeout(1200);
await mp.screenshot({ path: join(shotsDir, 'interact-10-mobile-menu.png') });
check('mobile menu opens', await mp.locator('[data-dp-menu]').isVisible());
check('no JS errors during interaction', errors.length === 0, errors.slice(0, 5).join(' || '));
await browser.close();
srv.kill();
rmSync(root, { recursive: true, force: true });
process.stdout.write(JSON.stringify(results) + '\n');
