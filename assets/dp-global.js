/* ==========================================================================
   Don Piton — dp-global.js (agent A)
   Implements the shared JS contract (BUILD-SPEC §4):
   window.DonPiton = { cart:{add,get,change,update,open,close}, formatMoney,
                       toast, scramble, reducedMotion, lockScroll }
   Loaded deferred in <head> before every section script.
   ========================================================================== */
(() => {
  'use strict';
  if (window.DonPiton && window.DonPiton.__ready) return;

  const config = (window.DonPitonConfig = window.DonPitonConfig || {});
  const routes = Object.assign(
    { root: '/', cart: '/cart', cart_add: '/cart/add', cart_change: '/cart/change', cart_update: '/cart/update', predictive_search: '/search/suggest', search: '/search' },
    config.routes || {}
  );
  config.routes = routes;
  const strings = config.strings || {};

  /* ---------- reduced motion (live) ---------- */
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const syncReduced = () => {
    config.reducedMotion = mqReduced.matches;
    document.documentElement.classList.toggle('dp-reduced-motion', mqReduced.matches);
  };
  syncReduced();
  if (mqReduced.addEventListener) mqReduced.addEventListener('change', syncReduced);
  else if (mqReduced.addListener) mqReduced.addListener(syncReduced);
  const motionOff = () => mqReduced.matches || config.scramble === false;

  /* ---------- helpers ---------- */
  const jsonUrl = (base) => base.replace(/\/$/, '') + '.js';
  const rootUrl = () => (routes.root || '/').replace(/\/$/, '');

  async function request(url, options = {}) {
    const res = await fetch(url, Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    }, options));
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || (data && data.status && Number(data.status) >= 400)) {
      const msg = (data && (data.description || data.message)) || strings.cartError || 'Error';
      const err = new Error(typeof msg === 'string' ? msg : (strings.cartError || 'Error'));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  }

  /* ---------- money ---------- */
  function formatMoney(cents, format) {
    let value = cents;
    if (value == null || value === '') value = 0;
    if (typeof value === 'string') {
      value = value.indexOf('.') > -1 ? Math.round(parseFloat(value) * 100) : parseInt(value, 10);
    }
    value = Number(value);
    if (!isFinite(value)) value = 0;
    const fmt = String(format || config.moneyFormat || '{{amount}}');
    const re = /\{\{\s*(\w+)\s*\}\}/;

    const delimit = (num, precision, thousands, decimal) => {
      thousands = thousands == null ? ',' : thousands;
      decimal = decimal == null ? '.' : decimal;
      const fixed = (Math.abs(num) / 100).toFixed(precision);
      const parts = fixed.split('.');
      const whole = parts[0].replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1' + thousands);
      const sign = num < 0 ? '-' : '';
      return sign + whole + (parts[1] ? decimal + parts[1] : '');
    };

    const match = fmt.match(re);
    let out;
    switch (match ? match[1] : 'amount') {
      case 'amount_no_decimals': out = delimit(value, 0); break;
      case 'amount_with_comma_separator': out = delimit(value, 2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': out = delimit(value, 0, '.', ','); break;
      case 'amount_with_apostrophe_separator': out = delimit(value, 2, "'", '.'); break;
      case 'amount_no_decimals_with_space_separator': out = delimit(value, 0, ' ', ''); break;
      case 'amount_with_space_separator': out = delimit(value, 2, ' ', ','); break;
      case 'amount_with_period_and_space_separator': out = delimit(value, 2, ' ', '.'); break;
      case 'amount':
      default: out = delimit(value, 2); break;
    }
    // money formats may contain HTML (e.g. <span class=money>); return plain text
    return fmt.replace(re, out).replace(/<[^>]*>/g, '').trim();
  }

  /* ---------- toast ---------- */
  let toastTimer = 0;
  function toast(message) {
    if (!message) return;
    let el = document.getElementById('dp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dp-toast';
      el.className = 'dp-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-atomic', 'true');
      document.body.appendChild(el);
    }
    clearTimeout(toastTimer);
    el.classList.remove('is-visible');
    // re-set text so screen readers announce repeats
    el.textContent = '';
    requestAnimationFrame(() => {
      el.textContent = String(message);
      el.classList.add('is-visible');
    });
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { if (!el.classList.contains('is-visible')) el.textContent = ''; }, 400);
    }, 3600);
  }

  /* ---------- scroll lock (re-entrant) ---------- */
  let lockCount = 0;
  function lockScroll(lock) {
    const html = document.documentElement;
    if (lock) {
      if (lockCount === 0) {
        const sbw = window.innerWidth - html.clientWidth;
        html.style.setProperty('--dp-scrollbar-w', Math.max(0, sbw) + 'px');
        html.classList.add('dp-scroll-locked');
        emit('dp:scroll:lock', { locked: true });
      }
      lockCount += 1;
    } else {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        html.classList.remove('dp-scroll-locked');
        html.style.removeProperty('--dp-scrollbar-w');
        emit('dp:scroll:lock', { locked: false });
      }
    }
    return lockCount > 0;
  }

  /* ---------- scramble (port of 1Brain ScrambleText / ScrambleIn) ---------- */
  const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+~|}{[]:;?><';
  const NBSP = ' ';
  const randomGlyph = () => SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
  const running = new WeakMap();

  function scramble(el, text, opts = {}) {
    if (!el) return () => {};
    const mode = opts.mode || 'in';
    const finalText = String(text != null ? text : (el.dataset.dpScrambleText || el.textContent || ''));
    if (!el.dataset.dpScrambleText) el.dataset.dpScrambleText = finalText;
    const prev = running.get(el);
    if (prev) prev();

    const chars = Array.from(finalText);
    const len = chars.length;

    if (motionOff() || !len) {
      if (mode === 'out') { el.textContent = finalText; el.style.opacity = '0'; }
      else { el.textContent = finalText; el.style.opacity = ''; }
      return () => {};
    }

    let raf = 0;
    let timer = 0;
    let done = false;
    const finish = (value) => { done = true; running.delete(el); if (value != null) el.textContent = value; };

    if (mode === 'hover') {
      // 25 ms interval (~40 fps); char i locks once frame >= i * 4; total len*4+4 frames
      let frame = 0;
      const total = len * 4 + 4;
      timer = window.setInterval(() => {
        frame += 1;
        if (frame >= total) {
          window.clearInterval(timer);
          finish(finalText);
          return;
        }
        let s = '';
        for (let i = 0; i < len; i++) {
          const c = chars[i];
          s += (c === ' ' || c === NBSP) ? c : (frame >= i * 4 ? c : randomGlyph());
        }
        el.textContent = s;
      }, 25);
      const cancel = () => {
        if (done) return;
        window.clearInterval(timer);
        finish(finalText); // on unhover reset immediately to the final text
      };
      running.set(el, cancel);
      return cancel;
    }

    const duration = Number(opts.duration) || (mode === 'out' ? 700 : 900);
    const start = performance.now();

    if (mode === 'out') {
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        el.style.opacity = String(1 - p);
        let s = '';
        for (let i = 0; i < len; i++) {
          const c = chars[i];
          s += (c === ' ') ? ' ' : (p < 0.85 ? randomGlyph() : NBSP);
        }
        el.textContent = s;
        if (p < 1) raf = requestAnimationFrame(tick);
        else finish(NBSP.repeat(len));
      };
      raf = requestAnimationFrame(tick);
    } else {
      // 'in': charStart = (i/len)*0.65, local = (p - charStart)/0.35
      el.style.opacity = '1';
      el.textContent = NBSP.repeat(len);
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        let s = '';
        for (let i = 0; i < len; i++) {
          const c = chars[i];
          if (c === ' ') { s += ' '; continue; }
          const local = (p - (i / len) * 0.65) / 0.35;
          s += local <= 0 ? NBSP : (local >= 1 ? c : randomGlyph());
        }
        el.textContent = s;
        if (p < 1) raf = requestAnimationFrame(tick);
        else finish(finalText);
      };
      raf = requestAnimationFrame(tick);
    }

    const cancel = () => {
      if (done) return;
      cancelAnimationFrame(raf);
      finish(null);
    };
    running.set(el, cancel);
    return cancel;
  }
  scramble.CHARS = SCRAMBLE_CHARS;
  scramble.randomGlyph = randomGlyph;

  /* Declarative hover decode: any [data-dp-scramble] element decodes when its
     closest a / button / [data-dp-scramble-zone] is hovered (fine pointers) or
     keyboard-focused. Put the real label in a .dp-sr sibling and aria-hide the
     scrambling span so assistive tech never reads glyph noise. */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const zoneOf = (node) => node && node.closest && node.closest('[data-dp-scramble-zone], a, button');
  const startZone = (zone) => {
    zone.querySelectorAll('[data-dp-scramble]').forEach((el) => {
      scramble(el, el.dataset.dpScrambleText || el.textContent, { mode: 'hover' });
    });
  };
  const stopZone = (zone) => {
    zone.querySelectorAll('[data-dp-scramble]').forEach((el) => {
      const c = running.get(el);
      if (c) c();
    });
  };
  document.addEventListener('mouseover', (e) => {
    if (!finePointer.matches) return;
    const zone = zoneOf(e.target);
    if (!zone || !zone.querySelector('[data-dp-scramble]')) return;
    if (e.relatedTarget && zone.contains(e.relatedTarget)) return;
    startZone(zone);
  });
  document.addEventListener('mouseout', (e) => {
    const zone = zoneOf(e.target);
    if (!zone || !zone.querySelector('[data-dp-scramble]')) return;
    if (e.relatedTarget && zone.contains(e.relatedTarget)) return;
    stopZone(zone);
  });
  document.addEventListener('focusin', (e) => {
    const zone = zoneOf(e.target);
    if (!zone || !zone.querySelector('[data-dp-scramble]')) return;
    try { if (!e.target.matches(':focus-visible')) return; } catch (err) { /* old browsers */ }
    startZone(zone);
  });
  document.addEventListener('focusout', (e) => {
    const zone = zoneOf(e.target);
    if (zone && zone.querySelector('[data-dp-scramble]')) stopZone(zone);
  });

  /* ---------- cart ---------- */
  let lastCart = null;

  function updateCounts(cart) {
    if (!cart) return;
    const count = Number(cart.item_count) || 0;
    document.querySelectorAll('[data-dp-cart-count]').forEach((el) => {
      el.textContent = String(count);
      el.dataset.count = String(count);
    });
    document.querySelectorAll('[data-dp-cart-count-label]').forEach((el) => {
      const tpl = strings.cartCountLabel || '';
      if (tpl) el.textContent = tpl.replace('[[count]]', count);
    });
    document.documentElement.toggleAttribute('data-dp-cart-empty', count === 0);
  }

  function changed(cart, source, extra) {
    lastCart = cart;
    emit('dp:cart:change', Object.assign({ cart, source }, extra || {}));
    return cart;
  }

  const cart = {
    get() {
      return request(jsonUrl(routes.cart), { method: 'GET' }).then((c) => { lastCart = c; updateCounts(c); return c; });
    },
    add(items) {
      const list = (Array.isArray(items) ? items : [items]).filter(Boolean).map((it) => {
        const out = { id: Number(it.id) || it.id, quantity: Number(it.quantity) || 1 };
        if (it.properties && Object.keys(it.properties).length) out.properties = it.properties;
        if (it.selling_plan) out.selling_plan = it.selling_plan;
        return out;
      });
      return request(jsonUrl(routes.cart_add), { method: 'POST', body: JSON.stringify({ items: list }) })
        .then(() => cart.get())
        .then((c) => changed(c, 'add', { items: list }));
    },
    change(key, quantity) {
      const body = { quantity: Math.max(0, Number(quantity) || 0) };
      if (typeof key === 'number' && key < 1000) body.line = key; else body.id = String(key);
      return request(jsonUrl(routes.cart_change), { method: 'POST', body: JSON.stringify(body) })
        .then((c) => { updateCounts(c); return changed(c, 'change', { key, quantity: body.quantity }); });
    },
    update(updates, extra) {
      const body = Object.assign({ updates: updates || {} }, extra || {});
      return request(jsonUrl(routes.cart_update), { method: 'POST', body: JSON.stringify(body) })
        .then((c) => { updateCounts(c); return changed(c, 'update', { updates }); });
    },
    open() {
      if (config.cartType === 'page' || !document.querySelector('dp-cart-drawer')) {
        window.location.href = routes.cart;
        return;
      }
      emit('dp:cart:open', {});
    },
    close() { emit('dp:cart:close', {}); },
    get state() { return lastCart; }
  };

  document.addEventListener('dp:cart:change', (e) => { if (e.detail && e.detail.cart) updateCounts(e.detail.cart); });

  // pages restored from bfcache may show a stale count
  window.addEventListener('pageshow', (e) => { if (e.persisted) cart.get().catch(() => {}); });

  /* ---------- public API ---------- */
  window.DonPiton = Object.assign(window.DonPiton || {}, {
    __ready: true,
    config,
    routes,
    cart,
    formatMoney,
    toast,
    scramble,
    lockScroll,
    rootUrl
  });
  // live getter (Object.assign would copy a frozen value)
  Object.defineProperty(window.DonPiton, 'reducedMotion', { get: () => mqReduced.matches, enumerable: true, configurable: true });

  document.documentElement.classList.remove('no-js');
  document.documentElement.classList.add('js');
  emit('dp:ready', {});
})();
