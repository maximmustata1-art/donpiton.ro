/* ==========================================================================
   Don Piton — dp-chrome.js
   <dp-header>      header height var, scroll state, home entrance, fullscreen
                    menu (focus trap, Esc, scroll lock, staggered scramble-in),
                    search overlay with predictive search (/search/suggest.json)
   <dp-cart-drawer> right sheet (desktop) / bottom sheet (mobile), re-rendered from the
                    section HTML the cart request returns (fetched only when missing)
   <dp-cart-page>   full cart page, re-rendered the same way (its section id is
                    registered in DonPiton.cart.sections)
   Delegated:       [data-dp-cart-open] → drawer, [data-dp-autosubmit] → country select,
                    cookie-preferences button, newsletter result focus
   Requires dp-global.js (window.DonPiton), loaded before this file.
   ========================================================================== */
(() => {
  'use strict';

  const DP = () => window.DonPiton || {};
  const cfg = () => window.DonPitonConfig || {};
  const strings = () => cfg().strings || {};
  const reduced = () => !!DP().reducedMotion;
  const raf2 = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));
  const NBSP = ' ';
  const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), iframe, [contenteditable="true"]';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function focusables(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE)).filter((n) =>
      !n.closest('[hidden]') && !n.closest('[inert]') && n.getClientRects().length > 0);
  }

  function trapTab(container, e) {
    if (e.key !== 'Tab') return;
    const items = focusables(container);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !container.contains(active))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (active === last || !container.contains(active))) { e.preventDefault(); first.focus(); }
  }

  // make everything outside `el` inert (siblings up the tree); returns a restore fn
  function inertOutside(el) {
    const changed = [];
    let node = el;
    while (node && node !== document.body && node.parentElement) {
      const parent = node.parentElement;
      Array.from(parent.children).forEach((sib) => {
        if (sib === node || sib.inert || sib.id === 'dp-toast') return;
        if (/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sib.tagName)) return;
        sib.inert = true;
        changed.push(sib);
      });
      node = parent;
    }
    return () => changed.forEach((s) => { s.inert = false; });
  }

  function lock(on) {
    const api = DP();
    if (typeof api.lockScroll === 'function') api.lockScroll(on);
  }

  function setRootVar(name, value) {
    document.documentElement.style.setProperty(name, value);
    // body[data-dp-scheme="light"] declares its own default; inline on body wins over it
    if (document.body) document.body.style.setProperty(name, value);
  }

  /* ======================================================================
     <dp-header>
     ====================================================================== */
  class DpHeader extends HTMLElement {
    connectedCallback() {
      this.bar = this.querySelector('[data-dp-header-bar]');
      this.menu = this.querySelector('[data-dp-menu]');
      this.search = this.querySelector('[data-dp-search]');
      this.menuBtn = this.querySelector('[data-dp-menu-open]');
      this.timers = [];
      this.menuOpen = false;
      this.searchOpen = false;

      // Bind once: if the element is moved (disconnected and reconnected) its own listeners
      // survive, and binding again would run every handler twice.
      if (!this.dpBound) {
        this.dpBound = true;
        this.onScroll = this.onScroll.bind(this);
        this.onKey = this.onKey.bind(this);
        this.onClick = this.onClick.bind(this);
        this.measure = this.measure.bind(this);
        this.addEventListener('click', this.onClick);
        if (this.search) this.setupSearch();
      }

      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.measure, { passive: true });
      document.addEventListener('keydown', this.onKey);
      document.addEventListener('shopify:section:load', this.measure);
      document.addEventListener('shopify:section:unload', this.measure);

      if ('ResizeObserver' in window) {
        this.ro = new ResizeObserver(this.measure);
        if (this.bar) this.ro.observe(this.bar);
      }
      this.measure();
      this.onScroll();
      this.setupEntrance();
    }

    disconnectedCallback() {
      window.removeEventListener('scroll', this.onScroll);
      window.removeEventListener('resize', this.measure);
      document.removeEventListener('keydown', this.onKey);
      document.removeEventListener('shopify:section:load', this.measure);
      document.removeEventListener('shopify:section:unload', this.measure);
      if (this.ro) this.ro.disconnect();
      clearTimeout(this.enterTimer);
      clearTimeout(this.searchTimer);
      clearTimeout(this.loadingTimer);
      this.timers.forEach(clearTimeout);
      if (this.menuOpen) this.closeMenu(true, false);
      if (this.searchOpen) this.closeSearch(true, false);
    }

    /* --- height var + scroll state --- */
    measure() {
      const ann = document.querySelector('.dp-announcement');
      if (this.ro && ann && ann !== this.observedAnn) { this.observedAnn = ann; this.ro.observe(ann); }
      let annH = 0;
      if (ann && ann.getClientRects().length) annH = ann.getBoundingClientRect().height;
      const barH = this.bar ? this.bar.getBoundingClientRect().height : 80;
      setRootVar('--dp-ann-h', Math.round(annH) + 'px');
      setRootVar('--dp-header-h', Math.round(annH + barH) + 'px');
    }

    onScroll() {
      if (this.scrollRaf) return;
      this.scrollRaf = requestAnimationFrame(() => {
        this.scrollRaf = 0;
        this.classList.toggle('is-scrolled', window.scrollY > 40);
      });
    }

    /* --- home: fade in after the film entrance (dp:home:entered), 4s fallback --- */
    setupEntrance() {
      if (!document.body.classList.contains('template-index')) return;
      const enter = () => { this.classList.add('is-entered'); clearTimeout(this.enterTimer); };
      if (document.documentElement.hasAttribute('data-dp-home-entered') || reduced() || cfg().designMode) { enter(); return; }
      window.addEventListener('dp:home:entered', enter, { once: true });
      this.enterTimer = setTimeout(enter, 4000);
    }

    /* --- events --- */
    onClick(e) {
      const t = e.target;
      if (t.closest('[data-dp-menu-open]')) { e.preventDefault(); this.openMenu(); return; }
      if (t.closest('[data-dp-menu-close]')) { e.preventDefault(); this.closeMenu(); return; }
      if (t.closest('[data-dp-search-open]') && this.search) {
        e.preventDefault();
        if (this.menuOpen) this.closeMenu(true, false);
        this.openSearch();
        return;
      }
      if (t.closest('[data-dp-search-close]')) { e.preventDefault(); this.closeSearch(); return; }
      // same-page anchors inside the menu: close it so the target is visible
      const link = t.closest('.dp-menu a[href]');
      if (link && this.menuOpen) {
        const url = new URL(link.href, location.href);
        if (url.pathname === location.pathname && url.hash) this.closeMenu(false, false);
      }
    }

    onKey(e) {
      if (e.key === 'Escape') {
        if (this.searchOpen) { e.preventDefault(); this.closeSearch(); }
        else if (this.menuOpen) { e.preventDefault(); this.closeMenu(); }
        return;
      }
      if (this.searchOpen) trapTab(this.search, e);
      else if (this.menuOpen) trapTab(this.menu, e);
    }

    /* --- fullscreen menu --- */
    openMenu() {
      if (!this.menu || this.menuOpen) return;
      this.menuOpen = true;
      this.lastFocus = document.activeElement;
      this.menu.hidden = false;
      if (this.menuBtn) this.menuBtn.setAttribute('aria-expanded', 'true');
      lock(true);
      this.restoreInert = inertOutside(this.menu);
      const texts = Array.from(this.menu.querySelectorAll('[data-dp-menu-text]'));
      const animate = !reduced() && cfg().scramble !== false && typeof DP().scramble === 'function';
      if (animate) {
        texts.forEach((el) => {
          const text = el.dataset.dpScrambleText || el.textContent;
          el.dataset.dpScrambleText = text;
          el.textContent = NBSP.repeat(Array.from(text).length);
        });
      }
      raf2(() => {
        this.menu.classList.add('is-open');
        const closeBtn = this.menu.querySelector('[data-dp-menu-close]');
        if (closeBtn) closeBtn.focus({ preventScroll: true });
        if (animate) {
          texts.forEach((el, i) => {
            this.timers.push(setTimeout(() => {
              if (this.menuOpen) DP().scramble(el, el.dataset.dpScrambleText, { mode: 'in', duration: 900 });
            }, 120 + i * 70));
          });
        }
      });
    }

    closeMenu(instant, returnFocus = true) {
      if (!this.menu || !this.menuOpen) return;
      this.menuOpen = false;
      this.timers.forEach(clearTimeout);
      this.timers = [];
      this.menu.classList.remove('is-open');
      if (this.menuBtn) this.menuBtn.setAttribute('aria-expanded', 'false');
      if (this.restoreInert) { this.restoreInert(); this.restoreInert = null; }
      lock(false);
      const finish = () => {
        if (this.menuOpen) return;
        this.menu.hidden = true;
        this.menu.querySelectorAll('[data-dp-menu-text]').forEach((el) => {
          if (el.dataset.dpScrambleText) { el.textContent = el.dataset.dpScrambleText; el.style.opacity = ''; }
        });
      };
      if (instant || reduced()) finish(); else setTimeout(finish, 520);
      if (returnFocus) {
        const target = (this.lastFocus && this.lastFocus.isConnected) ? this.lastFocus : this.menuBtn;
        if (target) target.focus({ preventScroll: true });
      }
    }

    /* --- search overlay --- */
    openSearch() {
      if (!this.search || this.searchOpen) return;
      this.searchOpen = true;
      if (!this.searchReturn) this.searchReturn = document.activeElement;
      if (this.menuBtn && this.searchReturn && this.menu && this.menu.contains(this.searchReturn)) this.searchReturn = this.menuBtn;
      this.search.hidden = false;
      lock(true);
      this.restoreInertSearch = inertOutside(this.search);
      raf2(() => {
        this.search.classList.add('is-open');
        if (this.input) { this.input.focus({ preventScroll: true }); this.input.select(); }
      });
    }

    closeSearch(instant, returnFocus = true) {
      if (!this.search || !this.searchOpen) return;
      this.searchOpen = false;
      this.search.classList.remove('is-open');
      if (this.restoreInertSearch) { this.restoreInertSearch(); this.restoreInertSearch = null; }
      lock(false);
      if (this.abort) this.abort.abort();
      const finish = () => { if (!this.searchOpen) this.search.hidden = true; };
      if (instant || reduced()) finish(); else setTimeout(finish, 420);
      const target = this.searchReturn;
      this.searchReturn = null;
      if (returnFocus && target && target.isConnected) target.focus({ preventScroll: true });
    }

    setupSearch() {
      this.input = this.search.querySelector('[data-dp-search-input]');
      this.results = this.search.querySelector('[data-dp-search-results]');
      this.status = this.search.querySelector('[data-dp-search-status]');
      this.predictive = !!(this.input && this.results && cfg().predictiveSearch !== false && this.input.getAttribute('role') === 'combobox');
      if (!this.predictive) return;
      this.input.addEventListener('input', () => {
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.query(this.input.value.trim()), 200);
      });
      this.input.addEventListener('keydown', (e) => this.onSearchKey(e));
      this.results.addEventListener('mousemove', (e) => {
        const opt = e.target.closest('[role="option"]');
        if (opt) this.setActive(this.options().indexOf(opt), false);
      });
    }

    options() { return this.results ? Array.from(this.results.querySelectorAll('[role="option"]')) : []; }

    setActive(i, scroll = true) {
      const opts = this.options();
      opts.forEach((o) => { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); });
      this.activeIndex = i;
      if (i < 0 || i >= opts.length) { this.input.removeAttribute('aria-activedescendant'); return; }
      const o = opts[i];
      o.classList.add('is-active');
      o.setAttribute('aria-selected', 'true');
      this.input.setAttribute('aria-activedescendant', o.id);
      if (scroll) o.scrollIntoView({ block: 'nearest' });
    }

    onSearchKey(e) {
      const opts = this.options();
      if (!opts.length || this.results.hidden) return;
      const cur = typeof this.activeIndex === 'number' ? this.activeIndex : -1;
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); this.setActive(cur + 1 >= opts.length ? 0 : cur + 1); break;
        case 'ArrowUp': e.preventDefault(); this.setActive(cur - 1 < 0 ? opts.length - 1 : cur - 1); break;
        case 'Home': if (cur > -1) { e.preventDefault(); this.setActive(0); } break;
        case 'End': if (cur > -1) { e.preventDefault(); this.setActive(opts.length - 1); } break;
        case 'Enter':
          if (cur > -1 && opts[cur]) { e.preventDefault(); window.location.href = opts[cur].href; }
          break;
        default: break;
      }
    }

    async query(q) {
      if (this.abort) this.abort.abort();
      clearTimeout(this.loadingTimer);
      if (q.length < 2) { this.setLoading(false); this.renderResults(null, q); return; }
      const routes = (DP().routes || cfg().routes || {});
      const base = routes.predictive_search || '/search/suggest';
      const url = `${base}.json?q=${encodeURIComponent(q)}&resources[type]=product,collection,page,article&resources[limit]=6&resources[limit_scope]=each&resources[options][unavailable_products]=last`;
      const ctrl = new AbortController();
      this.abort = ctrl;
      // a search that hangs is a failed search: stop after 8 s and say so
      let timedOut = false;
      const giveUp = setTimeout(() => { timedOut = true; ctrl.abort(); }, 8000);
      this.search.setAttribute('aria-busy', 'true');
      // show the loading state only for slow answers, so fast typing does not flicker
      this.loadingTimer = setTimeout(() => this.setLoading(true), 300);
      try {
        const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (ctrl.signal.aborted) return;
        this.renderResults(data, q);
      } catch (err) {
        // a failed request is not "no results": say so, and keep the full search one key away
        if (timedOut ? this.abort === ctrl : (err.name !== 'AbortError' && !ctrl.signal.aborted)) this.renderError(q);
      } finally {
        clearTimeout(giveUp);
        if (this.abort === ctrl) {
          clearTimeout(this.loadingTimer);
          this.setLoading(false);
          this.search.removeAttribute('aria-busy');
        }
      }
    }

    setLoading(on) {
      if (!this.results) return;
      this.results.classList.toggle('is-loading', on);
      if (!on) {
        const msg = this.results.querySelector('[data-dp-search-loading]');
        if (msg) { msg.remove(); if (!this.results.children.length) this.results.hidden = true; }
        return;
      }
      // no results on screen yet (or only a message): show a quiet loading line instead;
      // existing results stay and are dimmed through .is-loading
      if (this.results.hidden || !this.results.querySelector('.dp-search__group')) {
        const p = document.createElement('p');
        p.className = 'dp-search__empty';
        p.setAttribute('data-dp-search-loading', '');
        p.textContent = this.results.dataset.loadingText || strings().loading || '';
        this.results.replaceChildren(p);
        this.results.hidden = false;
      }
    }

    viewAllOption(q) {
      const s = strings();
      const routes = (DP().routes || cfg().routes || {});
      const all = `${routes.search || '/search'}?q=${encodeURIComponent(q)}&options%5Bprefix%5D=last`;
      return `<a class="dp-search__all" role="option" aria-selected="false" tabindex="-1" id="${this.results.id}-all" href="${esc(all)}"><span>${esc(s.searchViewAll || 'View all results')}</span><span aria-hidden="true">→</span></a>`;
    }

    renderError(q) {
      const msg = strings().searchError || this.results.dataset.errorText || strings().cartError || '';
      this.results.innerHTML = `<p class="dp-search__empty dp-search__error">${esc(msg)}</p>${this.viewAllOption(q)}`;
      this.results.hidden = false;
      this.activeIndex = -1;
      this.input.setAttribute('aria-expanded', 'true');
      this.input.removeAttribute('aria-activedescendant');
      if (this.status) this.status.textContent = msg;
    }

    renderResults(data, q) {
      if (!data) {
        this.results.hidden = true;
        this.results.innerHTML = '';
        this.input.setAttribute('aria-expanded', 'false');
        this.input.removeAttribute('aria-activedescendant');
        if (this.status) this.status.textContent = '';
        return;
      }
      const s = strings();
      const r = (data.resources && data.resources.results) || {};
      const groups = [
        ['products', s.searchProducts || 'Products'],
        ['collections', s.searchCollections || 'Collections'],
        ['pages', s.searchPages || 'Pages'],
        ['articles', s.searchArticles || 'Journal']
      ];
      const uid = this.results.id;
      let n = 0;
      let total = 0;
      let html = '';
      const withWidth = (src, w) => (src ? src + (src.indexOf('?') > -1 ? '&' : '?') + 'width=' + w : '');
      groups.forEach(([key, label], gi) => {
        const items = r[key] || [];
        if (!items.length) return;
        total += items.length;
        html += `<div class="dp-search__group" role="group" aria-labelledby="${uid}-g${gi}"><p class="dp-label dp-search__group-title" id="${uid}-g${gi}">${esc(label)}</p>`;
        items.forEach((it) => {
          const id = `${uid}-o${n++}`;
          if (key === 'products') {
            const img = (it.featured_image && it.featured_image.url) || it.image || '';
            const alt = (it.featured_image && it.featured_image.alt) || '';
            const price = it.price != null ? DP().formatMoney(it.price) : '';
            html += `<a class="dp-search__option" role="option" aria-selected="false" tabindex="-1" id="${id}" href="${esc(it.url)}">`
              + `<span class="dp-search__thumb">${img ? `<img src="${esc(withWidth(img, 160))}" alt="${esc(alt)}" width="56" height="70" loading="lazy">` : ''}</span>`
              + `<span class="dp-search__name">${esc(it.title)}</span>`
              + `<span class="dp-search__meta">${esc(price)}</span></a>`;
          } else {
            html += `<a class="dp-search__option dp-search__option--text" role="option" aria-selected="false" tabindex="-1" id="${id}" href="${esc(it.url)}">`
              + `<span class="dp-search__name">${esc(it.title)}</span><span class="dp-search__meta" aria-hidden="true">→</span></a>`;
          }
        });
        html += '</div>';
      });
      if (!total) {
        html += `<p class="dp-search__empty">${esc((s.searchNoResults || 'No results for [[terms]]').replace('[[terms]]', q))}</p>`;
      }
      html += this.viewAllOption(q);
      this.results.innerHTML = html;
      this.results.hidden = false;
      this.activeIndex = -1;
      this.input.setAttribute('aria-expanded', 'true');
      this.input.removeAttribute('aria-activedescendant');
      if (this.status) {
        this.status.textContent = total
          ? (s.searchResultsCount || '[[n]]').replace('[[n]]', total)
          : (s.searchNoResults || '').replace('[[terms]]', q);
      }
    }
  }
  if (!customElements.get('dp-header')) customElements.define('dp-header', DpHeader);

  /* ======================================================================
     Shared cart behaviour (drawer + page)
     ====================================================================== */
  class DpCartBase extends HTMLElement {
    connectedCallback() {
      if (!this.dpCartBound) {
        // element-scoped listeners are bound once (they survive a disconnect/reconnect)
        this.dpCartBound = true;
        this.onCartChange = this.onCartChange.bind(this);
        this.onClickBase = this.onClickBase.bind(this);
        this.onChangeBase = this.onChangeBase.bind(this);
        this.onKeyBase = this.onKeyBase.bind(this);
        this.pending = new Map();
        this.reqId = 0;
        this.addEventListener('click', this.onClickBase);
        this.addEventListener('change', this.onChangeBase);
        this.addEventListener('keydown', this.onKeyBase);
      }
      document.addEventListener('dp:cart:change', this.onCartChange);
    }

    disconnectedCallback() {
      document.removeEventListener('dp:cart:change', this.onCartChange);
      this.pending.forEach((t) => clearTimeout(t));
      this.pending.clear();
    }

    content() { return this.querySelector('[data-dp-cart-content]'); }

    // Section HTML this component can use straight from the cart request (no extra fetch).
    sectionFrom() { return undefined; }

    onCartChange(e) {
      const sections = e && e.detail && e.detail.sections;
      this.refreshing = this.refresh(this.sectionFrom(sections));
    }

    async refresh(given) {
      const id = ++this.reqId;
      try {
        const html = typeof given === 'string' ? given : await this.fetchFresh();
        if (id !== this.reqId) return true;
        if (!html) return false;
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const fresh = doc.querySelector('[data-dp-cart-content]');
        const current = this.content();
        if (!fresh || !current) return false;
        const focusKey = document.activeElement && current.contains(document.activeElement)
          ? (document.activeElement.closest('[data-line-key]') || {}).dataset : null;
        const focusRole = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.dpQty || (document.activeElement.hasAttribute('data-dp-qty-input') ? 'input' : '') : '';
        // the order note keeps its fold and what is being typed in it
        const noteWrap = current.querySelector('details.dp-cart-page__note');
        const noteOpen = !!(noteWrap && noteWrap.open);
        const noteText = noteWrap ? (noteWrap.querySelector('[data-dp-cart-note]') || {}).value : undefined;
        current.innerHTML = fresh.innerHTML;
        const noteNew = current.querySelector('details.dp-cart-page__note');
        if (noteNew) {
          if (noteOpen) noteNew.open = true;
          const area = noteNew.querySelector('[data-dp-cart-note]');
          if (area && typeof noteText === 'string' && noteText !== area.value) area.value = noteText;
        }
        this.afterRender(doc);
        if (focusKey && focusKey.lineKey) {
          const line = current.querySelector(`[data-line-key="${CSS.escape(focusKey.lineKey)}"]`);
          let target = null;
          if (line) target = focusRole === 'input' ? line.querySelector('[data-dp-qty-input]') : (focusRole ? line.querySelector(`[data-dp-qty="${focusRole}"]`) : null);
          if (!target || target.disabled) target = this.fallbackFocus();
          if (target) target.focus({ preventScroll: true });
        }
        return true;
      } catch (e) { return false; /* keep current markup */ }
    }

    afterRender() {}
    fallbackFocus() { return null; }

    setBusy(on) { this.setAttribute('aria-busy', on ? 'true' : 'false'); }

    async changeLine(key, qty) {
      const line = this.querySelector(`[data-line-key="${CSS.escape(key)}"]`);
      if (line) line.classList.add('is-loading');
      this.setBusy(true);
      try {
        const before = DP().cart.state;
        const cart = await DP().cart.change(key, qty);
        if (this.refreshing) await this.refreshing;
        // Shopify caps quantities at available stock without an error: tell the customer.
        // Otherwise announce the change, since the new subtotal appears silently.
        const item = cart && cart.items ? cart.items.find((it) => it.key === key) : null;
        if (qty > 0 && item && item.quantity < qty) DP().toast((strings().quantityError || '').replace('[[n]]', item.quantity) || strings().cartError);
        else if (qty === 0 && strings().removed) DP().toast(strings().removed);
        else if (qty > 0 && this.dataset.updatedText) DP().toast(this.dataset.updatedText);
        return before;
      } catch (err) {
        DP().toast(err.message || strings().cartError);
        this.refreshing = this.refresh();
        const ok = await this.refreshing;
        // the fresh cart could not be loaded either: put the line back as it was
        if (!ok && line && line.isConnected) {
          line.classList.remove('is-loading');
          const input = line.querySelector('[data-dp-qty-input]');
          const prev = input ? Number(input.dataset.dpQtyPrev) : NaN;
          if (input && isFinite(prev)) {
            input.value = prev;
            this.updateStepper(line, prev, input.max ? parseInt(input.max, 10) : Infinity);
          }
        }
      } finally {
        this.setBusy(false);
      }
      return null;
    }

    rememberQty(input) {
      if (input && !('dpQtyPrev' in input.dataset)) input.dataset.dpQtyPrev = input.defaultValue || input.getAttribute('value') || input.value;
    }

    // Enter in a quantity field applies the change now instead of submitting the form (checkout)
    onKeyBase(e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      const input = e.target.closest('[data-dp-qty-input]');
      if (!input) return;
      e.preventDefault();
      const line = input.closest('[data-line-key]');
      if (!line) return;
      const max = input.max ? parseInt(input.max, 10) : Infinity;
      let v = parseInt(input.value, 10);
      if (!isFinite(v) || v < 0) v = 0;
      v = Math.min(max, v);
      input.value = v;
      this.rememberQty(input);
      this.updateStepper(line, v, max);
      clearTimeout(this.pending.get(line.dataset.lineKey));
      this.pending.delete(line.dataset.lineKey);
      this.changeLine(line.dataset.lineKey, v);
    }

    scheduleChange(key, qty) {
      clearTimeout(this.pending.get(key));
      this.pending.set(key, setTimeout(() => { this.pending.delete(key); this.changeLine(key, qty); }, 280));
    }

    onClickBase(e) {
      const step = e.target.closest('[data-dp-qty]');
      if (step) {
        e.preventDefault();
        const line = step.closest('[data-line-key]');
        const input = line && line.querySelector('[data-dp-qty-input]');
        if (!input) return;
        const max = input.max ? parseInt(input.max, 10) : Infinity;
        let v = parseInt(input.value, 10) || 0;
        v = step.dataset.dpQty === 'plus' ? Math.min(max, v + 1) : Math.max(0, v - 1);
        this.rememberQty(input);
        input.value = v;
        this.updateStepper(line, v, max);
        this.scheduleChange(line.dataset.lineKey, v);
        return;
      }
      const remove = e.target.closest('[data-dp-remove]');
      if (remove) {
        e.preventDefault();
        const line = remove.closest('[data-line-key]');
        if (line) this.changeLine(line.dataset.lineKey, 0);
      }
    }

    onChangeBase(e) {
      const input = e.target.closest('[data-dp-qty-input]');
      if (!input) return;
      const line = input.closest('[data-line-key]');
      const max = input.max ? parseInt(input.max, 10) : Infinity;
      let v = parseInt(input.value, 10);
      if (!isFinite(v) || v < 0) v = 0;
      v = Math.min(max, v);
      input.value = v;
      this.rememberQty(input);
      this.updateStepper(line, v, max);
      this.scheduleChange(line.dataset.lineKey, v);
    }

    updateStepper(line, v, max) {
      const plus = line.querySelector('[data-dp-qty="plus"]');
      if (plus) plus.disabled = v >= max;
    }
  }

  /* ======================================================================
     <dp-cart-drawer>
     ====================================================================== */
  class DpCartDrawer extends DpCartBase {
    connectedCallback() {
      const first = !this.dpCartBound;
      super.connectedCallback();
      this.panel = this.querySelector('[data-dp-drawer-panel]');
      this.isOpen = false;
      if (first) {
        this.onOpen = (e) => this.open((e && e.detail) || {});
        this.onClose = () => this.close();
        this.onKey = this.onKey.bind(this);
        this.onClickDrawer = this.onClickDrawer.bind(this);
        this.onEditorSelect = (e) => { if (e.detail && e.detail.sectionId === this.dataset.sectionId) this.open(); };
        this.onEditorDeselect = (e) => { if (e.detail && e.detail.sectionId === this.dataset.sectionId) this.close(); };
        this.addEventListener('click', this.onClickDrawer);
      }
      document.addEventListener('dp:cart:open', this.onOpen);
      document.addEventListener('dp:cart:close', this.onClose);
      document.addEventListener('keydown', this.onKey);
      document.addEventListener('shopify:section:select', this.onEditorSelect);
      document.addEventListener('shopify:section:deselect', this.onEditorDeselect);
    }

    disconnectedCallback() {
      super.disconnectedCallback();
      document.removeEventListener('dp:cart:open', this.onOpen);
      document.removeEventListener('dp:cart:close', this.onClose);
      document.removeEventListener('keydown', this.onKey);
      document.removeEventListener('shopify:section:select', this.onEditorSelect);
      document.removeEventListener('shopify:section:deselect', this.onEditorDeselect);
      if (this.isOpen) { this.isOpen = false; if (this.restoreInert) this.restoreInert(); lock(false); }
    }

    fetchFresh() {
      const routes = DP().routes || cfg().routes || {};
      let root = routes.root || '/';
      if (!root.endsWith('/')) root += '/';
      return fetch(`${root}?sections=dp-cart-drawer`, { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => json && json['dp-cart-drawer']);
    }

    sectionFrom(sections) {
      return sections && typeof sections['dp-cart-drawer'] === 'string' ? sections['dp-cart-drawer'] : undefined;
    }

    afterRender(doc) {
      // the heading carries the visible count and its spoken "N products" text
      const fresh = doc.querySelector('[data-dp-drawer-title]');
      const title = this.querySelector('[data-dp-drawer-title]');
      if (fresh && title) title.innerHTML = fresh.innerHTML;
    }

    // the backdrop also carries [data-dp-drawer-close]; focus must go to the real button
    closeButton() { return this.querySelector('button[data-dp-drawer-close]'); }

    fallbackFocus() { return this.closeButton(); }

    onClickDrawer(e) {
      if (e.target.closest('[data-dp-drawer-close]')) { e.preventDefault(); this.close(); }
    }

    onKey(e) {
      if (!this.isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); this.close(); return; }
      if (this.panel) trapTab(this.panel, e);
    }

    open(detail = {}) {
      if (this.isOpen) return;
      this.isOpen = true;
      this.lastFocus = document.activeElement;
      this.opener = detail.opener instanceof HTMLElement ? detail.opener : null;
      this.hidden = false;
      lock(true);
      this.restoreInert = inertOutside(this);
      raf2(() => {
        this.classList.add('is-open');
        // after an add, start at the heading so the customer hears "Cart, N products"
        const heading = this.querySelector('[data-dp-drawer-title]');
        const target = (detail.source === 'add' && heading) || this.closeButton() || this.panel;
        if (target) target.focus({ preventScroll: true });
      });
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.classList.remove('is-open');
      if (this.restoreInert) { this.restoreInert(); this.restoreInert = null; }
      lock(false);
      const finish = () => { if (!this.isOpen) this.hidden = true; };
      if (reduced()) finish(); else setTimeout(finish, 620);
      // The Add button is disabled while it adds, so focus may have fallen to <body>:
      // then return to the element that asked for the drawer.
      const usable = (el) => el && el.isConnected && el !== document.body && !el.disabled;
      const target = usable(this.lastFocus) ? this.lastFocus : (usable(this.opener) ? this.opener : null);
      this.lastFocus = null;
      this.opener = null;
      if (target) target.focus({ preventScroll: true });
    }
  }
  if (!customElements.get('dp-cart-drawer')) customElements.define('dp-cart-drawer', DpCartDrawer);

  /* ======================================================================
     <dp-cart-page>
     ====================================================================== */
  class DpCartPage extends DpCartBase {
    connectedCallback() {
      super.connectedCallback();
      // ask Shopify to render this section in the same request as every cart change
      const ids = DP().cart && DP().cart.sections;
      if (ids && this.dataset.sectionId) ids.add(this.dataset.sectionId);
    }
    disconnectedCallback() {
      super.disconnectedCallback();
      const ids = DP().cart && DP().cart.sections;
      if (ids && this.dataset.sectionId) ids.delete(this.dataset.sectionId);
    }
    sectionFrom(sections) {
      const html = sections && sections[this.dataset.sectionId];
      return typeof html === 'string' ? html : undefined;
    }
    onChangeBase(e) {
      const note = e.target.closest('[data-dp-cart-note]');
      if (note) {
        // through the shared cart queue, so it cannot race a quantity change; a failure is said out loud
        DP().cart.update({}, { note: note.value }).catch((err) => DP().toast((err && err.message) || strings().cartError));
        return;
      }
      super.onChangeBase(e);
    }
    fetchFresh() {
      const id = this.dataset.sectionId;
      return fetch(`${window.location.pathname}?section_id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.text() : null));
    }
    fallbackFocus() { return this.querySelector('[data-dp-cart-heading]'); }
  }
  if (!customElements.get('dp-cart-page')) customElements.define('dp-cart-page', DpCartPage);

  /* ======================================================================
     <dp-modal-details> — <details> used as a modal (password page owner login)
     ====================================================================== */
  class DpModalDetails extends HTMLElement {
    connectedCallback() {
      this.details = this.querySelector('details');
      if (!this.details) return;
      this.summary = this.details.querySelector('summary');
      this.backdrop = this.querySelector('[data-dp-modal-backdrop]');
      this.card = this.querySelector('[role="dialog"]') || this.backdrop;
      this.locked = false;
      this.onToggle = () => this.sync(true);
      this.onKey = (e) => {
        if (!this.details.open) return;
        if (e.key === 'Escape') { e.preventDefault(); this.close(); return; }
        if (this.card) trapTab(this.card, e);
      };
      this.details.addEventListener('toggle', this.onToggle);
      document.addEventListener('keydown', this.onKey);
      this.addEventListener('click', (e) => {
        if (e.target.closest('[data-dp-modal-close]') || e.target === this.backdrop) { e.preventDefault(); this.close(); }
      });
      if (this.details.open) this.sync(false);
    }
    disconnectedCallback() {
      if (!this.details) return;
      this.details.removeEventListener('toggle', this.onToggle);
      document.removeEventListener('keydown', this.onKey);
      if (this.locked) { this.locked = false; lock(false); }
    }
    sync(returnFocus) {
      if (this.details.open) {
        if (!this.locked) { this.locked = true; lock(true); }
        const first = this.card && (this.card.querySelector('input:not([type="hidden"])') || focusables(this.card)[0]);
        if (first) requestAnimationFrame(() => first.focus({ preventScroll: true }));
      } else {
        if (this.locked) { this.locked = false; lock(false); }
        if (returnFocus && this.summary) this.summary.focus({ preventScroll: true });
      }
    }
    close() { this.details.open = false; }
  }
  if (!customElements.get('dp-modal-details')) customElements.define('dp-modal-details', DpModalDetails);

  /* ======================================================================
     Delegated behaviour
     ====================================================================== */
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-dp-cart-open]');
    if (!trigger) return;
    if (cfg().cartType === 'page') return;
    if (document.body.classList.contains('template-cart')) return;
    if (!document.querySelector('dp-cart-drawer')) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    if (DP().cart) DP().cart.open({ opener: trigger });
  });

  /* Cookie preferences: "Setări cookie-uri" reopens Shopify's native privacy banner.
     The button stays hidden unless that API exists. */
  function cookiePrefsFn() {
    // Shopify's cookie banner exposes window.privacyBanner.showPreferences() when it is enabled
    const pb = window.privacyBanner;
    if (pb && typeof pb.showPreferences === 'function') return () => pb.showPreferences();
    const cp = window.Shopify && window.Shopify.customerPrivacy;
    if (cp && typeof cp.showPreferences === 'function') return () => cp.showPreferences();
    return null;
  }
  function syncCookieButtons() {
    const fn = cookiePrefsFn();
    document.querySelectorAll('[data-dp-cookie-prefs-item]').forEach((el) => { el.hidden = !fn; });
    return !!fn;
  }
  let cookieTries = 0;
  const pollCookie = () => {
    if (syncCookieButtons() || ++cookieTries > 12) return;
    setTimeout(pollCookie, 750);
  };
  const initCookie = () => {
    const S = window.Shopify;
    if (S && typeof S.loadFeatures === 'function' && !S.customerPrivacy) {
      try { S.loadFeatures([{ name: 'consent-tracking-api', version: '1.0' }], () => syncCookieButtons()); } catch (e) { /* optional */ }
    }
    pollCookie();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCookie); else initCookie();
  // the banner script can arrive after the short poll above
  window.addEventListener('load', syncCookieButtons, { once: true });
  document.addEventListener('visitorConsentCollected', syncCookieButtons);
  document.addEventListener('shopify:section:load', syncCookieButtons);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dp-cookie-prefs]');
    if (!btn) return;
    const fn = cookiePrefsFn();
    if (fn) { e.preventDefault(); fn(); }
  });

  /* Country select: a pointer choice submits straight away; a keyboard change (arrow keys can
     fire "change" on every step) only reveals the form's "Update" button, so the page never
     reloads while someone is still moving through the list. */
  document.addEventListener('keydown', (e) => {
    const el = e.target.closest && e.target.closest('[data-dp-autosubmit]');
    if (el) el.dataset.dpKeyed = '1';
  });
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('[data-dp-autosubmit]');
    if (el) delete el.dataset.dpKeyed;
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-dp-autosubmit]');
    if (!el || !el.form) return;
    if (el.dataset.dpKeyed) {
      const apply = el.form.querySelector('[data-dp-autosubmit-apply]');
      if (apply) { apply.classList.add('is-visible'); return; }
    }
    if (typeof el.form.requestSubmit === 'function') el.form.requestSubmit();
    else el.form.submit();
  });

  /* After the footer newsletter posts, the page reloads at the form: move focus to the
     confirmation, or to the email field when there is an error, so it is announced. */
  const focusNewsletterResult = () => {
    const ok = document.querySelector('.dp-footer .dp-newsletter__success');
    const bad = document.querySelector('.dp-footer .dp-newsletter [aria-invalid="true"]');
    const target = ok || bad;
    if (target) target.focus({ preventScroll: false });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', focusNewsletterResult, { once: true });
  else focusNewsletterResult();

  // CSS hides no-JavaScript fallbacks (cart "Update" button, country "Update" button) only
  // once this file has actually run, not merely because JavaScript is enabled.
  document.documentElement.classList.add('dp-chrome-ready');
})();
