/* ==========================================================================
   Don Piton — dp-global.js
   The shared JS contract every section script relies on:
   window.DonPiton = { cart:{add,get,change,update,open,close,state,sections},
                       cartCountLabel, plural, request, formatMoney, toast,
                       scramble, reducedMotion, lockScroll }
   Events on document: dp:cart:change {cart, source, sections}, dp:cart:open
   {opener, source}, dp:cart:close, dp:ready.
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

  /* One fetch helper for JSON endpoints. It always settles: a request that hangs is
     aborted after 15 s and rejects with the translated generic error, so no button
     or spinner that waits on it can stay stuck. */
  const REQUEST_TIMEOUT = 15000;
  async function request(url, options = {}) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), options.timeout || REQUEST_TIMEOUT) : 0;
    let res;
    try {
      res = await fetch(url, Object.assign({
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
      }, options, ctrl ? { signal: ctrl.signal } : {}));
    } catch (e) {
      const err = new Error(strings.cartError || 'Error');
      err.status = 0;
      err.cause = e;
      throw err;
    } finally {
      clearTimeout(timer);
    }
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
    // While a heading shows random glyphs, assistive technology reads the real text instead.
    const named = mode !== 'hover' && /^H[1-6]$/.test(el.tagName) && !el.hasAttribute('aria-label');
    if (named) el.setAttribute('aria-label', finalText);
    const finish = (value) => {
      done = true;
      running.delete(el);
      if (value != null) el.textContent = value;
      if (named) el.removeAttribute('aria-label');
    };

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

  /* ---------- plurals ---------- */
  /* Romanian needs three forms (1 produs / 2 produse / 20 de produse). The layout renders one
     sample sentence per form; the right sample is picked here and its number swapped in. */
  let pluralRules = null;
  try { pluralRules = new Intl.PluralRules(config.locale || document.documentElement.lang || 'ro'); } catch (e) { pluralRules = null; }
  function plural(n, forms) {
    if (!forms) return '';
    let cat = 'other';
    try { if (pluralRules) cat = pluralRules.select(Number(n) || 0); } catch (e) { cat = 'other'; }
    const tpl = forms[cat] || forms.other || forms.few || forms.one || '';
    return String(tpl).replace(/\d+/, String(n));
  }
  const cartCountLabel = (n) => plural(Number(n) || 0, strings.cartCount);

  /* ---------- cart ---------- */
  let lastCart = null;

  function updateCounts(cart) {
    if (!cart) return;
    const count = Number(cart.item_count) || 0;
    document.querySelectorAll('[data-dp-cart-count]').forEach((el) => {
      el.textContent = String(count);
      el.dataset.count = String(count);
    });
    const label = cartCountLabel(count);
    if (label) document.querySelectorAll('[data-dp-cart-count-label]').forEach((el) => { el.textContent = label; });
    document.documentElement.toggleAttribute('data-dp-cart-empty', count === 0);
  }

  function changed(cart, source, extra) {
    // a missing cart (read-back failed) keeps the last known one: never report an empty cart by mistake
    if (cart) lastCart = cart;
    emit('dp:cart:change', Object.assign({ cart, source }, extra || {}));
    return cart;
  }

  /* Cart writes run one at a time, in the order they were asked for. Two quick taps on
     different lines would otherwise race, and the page could show a cart the server no
     longer has. A failed write does not block the ones queued after it. */
  let queue = Promise.resolve();
  const enqueue = (fn) => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => {});
    return run;
  };

  /* Sections Shopify should re-render in the same request as a cart write (max 5).
     Components add their section id on connect: DonPiton.cart.sections.add(id). */
  const sectionIds = new Set();
  const sectionParams = () => {
    const ids = Array.from(sectionIds);
    if (document.querySelector('dp-cart-drawer') && ids.indexOf('dp-cart-drawer') === -1) ids.unshift('dp-cart-drawer');
    if (!ids.length) return {};
    return { sections: ids.slice(0, 5).join(','), sections_url: window.location.pathname };
  };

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
      return enqueue(() => request(jsonUrl(routes.cart_add), { method: 'POST', body: JSON.stringify(Object.assign({ items: list }, sectionParams())) })
        .then((added) => {
          const sections = (added && added.sections) || undefined;
          // The items are in the cart at this point. If reading the cart back fails, report the
          // add as done with the last known cart (or none) rather than as an error, and never
          // with a made-up empty cart that would set the count badge to zero.
          return cart.get().catch(() => lastCart || null)
            .then((c) => changed(c, 'add', { items: list, sections }));
        }));
    },
    change(key, quantity) {
      const body = { quantity: Math.max(0, Number(quantity) || 0) };
      if (typeof key === 'number' && key < 1000) body.line = key; else body.id = String(key);
      return enqueue(() => request(jsonUrl(routes.cart_change), { method: 'POST', body: JSON.stringify(Object.assign(body, sectionParams())) })
        .then((c) => {
          const sections = (c && c.sections) || undefined;
          updateCounts(c);
          return changed(c, 'change', { key, quantity: body.quantity, sections });
        }));
    },
    update(updates, extra) {
      const body = Object.assign({ updates: updates || {} }, extra || {}, sectionParams());
      return enqueue(() => request(jsonUrl(routes.cart_update), { method: 'POST', body: JSON.stringify(body) })
        .then((c) => {
          const sections = (c && c.sections) || undefined;
          updateCounts(c);
          return changed(c, 'update', { updates, sections });
        }));
    },
    /* options: { opener: the element to return focus to, source: 'add' when a product was just added } */
    open(options) {
      if (config.cartType === 'page' || !document.querySelector('dp-cart-drawer')) {
        window.location.href = routes.cart;
        return;
      }
      emit('dp:cart:open', options && typeof options === 'object' && !(options instanceof Event) ? options : {});
    },
    close() { emit('dp:cart:close', {}); },
    sections: sectionIds,
    get state() { return lastCart; }
  };

  document.addEventListener('dp:cart:change', (e) => { if (e.detail && e.detail.cart) updateCounts(e.detail.cart); });

  // A page restored from the back/forward cache shows the cart as it was when the visitor left:
  // read it again and let the drawer and the cart page re-render.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) cart.get().then((c) => changed(c, 'restore')).catch(() => {});
  });

  /* ---------- looping films: pause / play (WCAG 2.2.2) ----------
     Any element with [data-dp-loopvideo] that contains a muted, looping <video> gets one small
     button. The film plays only while it is on screen, never under reduced motion unless the
     visitor presses play, and stays paused once the visitor pauses it. The wrapper must be
     positioned and must not be aria-hidden; data-dp-loopvideo="top" puts the button top-right. */
  const loops = new Map();
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.5 2.5v11l9-5.5z"/></svg>';

  function setupLoop(wrap) {
    if (loops.has(wrap)) return;
    const video = wrap.querySelector('video');
    if (!video) return;
    video.muted = true;
    video.loop = true;
    video.removeAttribute('autoplay');
    video.controls = false;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dp-loopbtn';
    const state = { video, btn, userPaused: mqReduced.matches, visible: false, io: null };
    const render = () => {
      const playing = !video.paused;
      btn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
      btn.setAttribute('aria-label', (playing ? strings.videoPause : strings.videoPlay) || '');
      wrap.classList.toggle('is-film-paused', !playing);
    };
    const sync = () => {
      if (state.visible && !state.userPaused) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
      else video.pause();
    };
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.userPaused = !video.paused;
      sync();
    });
    video.addEventListener('play', render);
    video.addEventListener('pause', render);
    wrap.appendChild(btn);
    if ('IntersectionObserver' in window) {
      state.io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { state.visible = en.isIntersecting; sync(); });
      }, { threshold: 0.25 });
      state.io.observe(video);
    } else {
      state.visible = true;
      sync();
    }
    render();
    loops.set(wrap, state);
  }
  function teardownLoop(wrap) {
    const st = loops.get(wrap);
    if (!st) return;
    if (st.io) st.io.disconnect();
    st.video.pause();
    st.btn.remove();
    loops.delete(wrap);
  }
  const initLoops = (scope) => (scope || document).querySelectorAll('[data-dp-loopvideo]').forEach(setupLoop);
  const dropLoops = (scope) => loops.forEach((st, wrap) => { if (!wrap.isConnected || (scope && scope.contains(wrap))) teardownLoop(wrap); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => initLoops());
  else initLoops();
  document.addEventListener('shopify:section:load', (e) => { dropLoops(); initLoops(e.target); });
  document.addEventListener('shopify:section:unload', (e) => dropLoops(e.target));
  const onReducedChange = () => { if (mqReduced.matches) loops.forEach((st) => { st.userPaused = true; st.video.pause(); }); };
  if (mqReduced.addEventListener) mqReduced.addEventListener('change', onReducedChange);

  /* ---------- public API ---------- */
  window.DonPiton = Object.assign(window.DonPiton || {}, {
    __ready: true,
    config,
    routes,
    cart,
    cartCountLabel,
    plural,
    request,
    initLoopVideos: initLoops,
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
